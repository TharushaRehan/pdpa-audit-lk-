import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { DUTIES, getStatus, ITEMISED_DUTIES, PROVISIONS, STATUS_ORDER, VERSION } from './duties.mjs';

const SECRET_PATTERNS = [
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY/],
  ['a signed token', /\beyJ[\w-]{10,}\.[\w-]{10,}\./],
  ['a cloud access key', /\b(AKIA|ASIA)[A-Z0-9]{16}\b|\bAIza[\w-]{35}\b/],
  ['an API key or token', /\b(sk|pk|rk|sb)_(live|test|secret|publishable)_\w{8,}|\bsk-[\w-]{16,}|\b(ghp|gho|ghs|github_pat|glpat)[_-]\w{16,}|\bxox[abprs]-[\w-]{10,}|\bSG\.[\w-]{16,}/],
  ['a URL with a password', /:\/\/[^\s/:@]+:[^\s/@]+@/],
  ['a setting with a value', /\b[A-Z][A-Z0-9_]*(SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE_KEY)[A-Z0-9_]*\s*=\s*["']?[^\s"'<[*(]{6,}/],
];
const PERSONAL_PATTERNS = [
  ['an email address', /[\w.+-]+@[\w-]+\.[a-z]{2,}/i],
  ['a national identity number', /\b(\d{9}[VX]|(19|20)\d{10})\b/i],
  ['a phone number', /(\+94|\b0)[ -]?\d{2}[ -]?\d{3}[ -]?\d{4}\b/],
];
const EVIDENCE_FIELDS = {
  code: ['file', 'line'],
  document: ['document'],
  answer: ['questionId', 'answer', 'date'],
  search: ['searched'],
  technical_documentation: ['url', 'date'],
};
// Neither kind shows what the product does.
const INDIRECT_EVIDENCE = new Set(['search', 'technical_documentation']);
const NEEDS_FIX = new Set(['gap', 'partly_met']);

const typeOf = (value) => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return Number.isInteger(value) ? 'integer' : typeof value;
};

// Supports only the JSON Schema keywords that the schemas in assets/ use.
export function checkSchema(schema, value, root = schema, at = '') {
  if (schema.$ref) return checkSchema(root.$defs[schema.$ref.split('/').at(-1)], value, root, at);
  const where = at || 'the file';
  if ('const' in schema) return value === schema.const ? [] : [`${where} must be ${JSON.stringify(schema.const)}`];
  if (schema.enum) return schema.enum.includes(value) ? [] : [`${where} must be one of: ${schema.enum.join(', ')}`];

  const type = typeOf(value);
  const allowed = [schema.type].flat();
  if (!allowed.includes(type)) return [`${where} must be ${allowed.join(' or ')}, not ${type}`];
  if (type === 'string') {
    if (schema.minLength && value.trim().length < schema.minLength) return [`${where} must not be empty`];
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) return [`${where} does not match ${schema.pattern}`];
  }
  if (type === 'integer' && value < (schema.minimum ?? -Infinity)) return [`${where} must be at least ${schema.minimum}`];
  if (type === 'array') {
    const short = value.length < (schema.minItems ?? 0) ? [`${where} needs at least ${schema.minItems} entry`] : [];
    return [...short, ...value.flatMap((item, index) => checkSchema(schema.items, item, root, `${at}[${index}]`))];
  }
  if (type === 'object') {
    const join = (key) => (at ? `${at}.${key}` : key);
    return [
      ...schema.required.filter((key) => !Object.hasOwn(value, key)).map((key) => `${join(key)} is missing`),
      ...Object.keys(value).flatMap((key) => (Object.hasOwn(schema.properties, key)
        ? checkSchema(schema.properties[key], value[key], root, join(key))
        : [`${join(key)} is not a known field`])),
    ];
  }
  return [];
}

function forEachString(value, visit, at = '') {
  if (typeof value === 'string') visit(value, at);
  else if (Array.isArray(value)) value.forEach((item, index) => forEachString(item, visit, `${at}[${index}]`));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => forEachString(item, visit, at ? `${at}.${key}` : key));
}

export const findDuplicates = (values) => [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];

// Names the place and kind of each match, never the matched text.
export function checkContent(value) {
  const errors = [];
  const warnings = [];
  forEachString(value, (text, at) => {
    for (const [label, pattern] of SECRET_PATTERNS) if (pattern.test(text)) errors.push(`${at} appears to contain ${label}. Remove it`);
    for (const [label, pattern] of PERSONAL_PATTERNS) if (pattern.test(text)) warnings.push(`${at} appears to contain ${label}. Remove it if it belongs to a real person`);
  });
  return { errors, warnings };
}

export function isRealDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function checkCitation(productRoot, { file, line }) {
  if (path.isAbsolute(file) || file.split(/[\\/]/).includes('..')) return 'must be a path inside the product folder';
  try {
    const absolute = path.join(productRoot, file);
    const relative = path.relative(realpathSync(productRoot), realpathSync(absolute));
    if (relative.startsWith('..')) return 'leads outside the product folder';
    if (!lstatSync(absolute).isFile()) return 'is not a file';
    if (line && line > readFileSync(absolute, 'utf8').split('\n').length) return `has fewer than ${line} lines`;
  } catch {
    return 'does not exist';
  }
  return null;
}

function checkConfirmation({ confirmation }, errors) {
  const { apps, missingApps, partial, partialAccepted } = confirmation;
  for (const id of findDuplicates(apps.map((app) => app.id))) errors.push(`confirmation.apps uses the ID "${id}" more than once`);
  if (partial !== missingApps.length > 0) errors.push('confirmation.partial must be true exactly when missingApps has entries');
  if (partial && !partialAccepted) errors.push('confirmation.partialAccepted must be true: a partial audit needs the user\'s explicit acceptance');
}

function checkDuty(duty, { at, appIds, expectedStatus, errors }) {
  if (expectedStatus && duty.legalStatus !== expectedStatus) errors.push(`${at}.legalStatus must be ${expectedStatus} on the audit date`);
  for (const { app } of duty.byApp) if (!appIds.has(app)) errors.push(`${at}.byApp refers to unknown app "${app}"`);
  for (const app of findDuplicates(duty.byApp.map((entry) => entry.app))) errors.push(`${at}.byApp lists "${app}" more than once`);

  const parts = [...duty.byApp, ...(duty.items ?? [])].map((entry) => entry.result);
  if (duty.result === 'met' && parts.some((result) => !['met', 'not_applicable'].includes(result))) {
    errors.push(`${at} cannot be met while an app or item is not`);
  }
  if (duty.result === 'not_applicable' && parts.some((result) => result !== 'not_applicable')) {
    errors.push(`${at} cannot be not_applicable while it applies to an app or item`);
  }
  if (parts.includes('gap') && !NEEDS_FIX.has(duty.result)) errors.push(`${at} must be gap or partly_met, because an app or item has a gap`);
  if (duty.result === 'met' && duty.evidence.every(({ type }) => INDIRECT_EVIDENCE.has(type))) {
    errors.push(`${at} cannot be met without evidence from the product: missing evidence is never met`);
  }
  if (NEEDS_FIX.has(duty.result) && duty.evidence.every(({ type }) => type === 'technical_documentation')) {
    errors.push(`${at} rests on technical documentation alone, which does not show what the product does`);
  }

  const letters = Object.keys(ITEMISED_DUTIES[duty.id] ?? {}).join('');
  if (letters && duty.result !== 'not_applicable') {
    const given = (duty.items ?? []).map((entry) => entry.item).join('');
    if (given !== letters) errors.push(`${at}.items must list (${letters[0]}) to (${letters.at(-1)}) once each, in order`);
  }
}

function findUncitedGaps(duty, apps) {
  const files = duty.evidence.map(({ file }) => file).filter(Boolean);
  const isCited = ({ path: folder }) => folder === '.' || files.some((file) => file.startsWith(`${folder.replace(/^\.\/|\/$/g, '')}/`));
  return duty.byApp.filter(({ app, result }) => result === 'gap' && apps.has(app) && !isCited(apps.get(app))).map(({ app }) => app);
}

function checkFixes({ duties, fixes }, appIds, errors) {
  const byId = new Map(duties.map((duty) => [duty.id, duty]));
  const covered = new Set(fixes.flatMap((fix) => fix.dutyIds));
  for (const duty of duties) {
    if (NEEDS_FIX.has(duty.result) && !covered.has(duty.id)) errors.push(`${duty.id} is ${duty.result} but has no entry in fixes`);
  }
  let previous = 0;
  fixes.forEach((fix, index) => {
    const at = `fixes[${index}]`;
    if (fix.rank !== index + 1) errors.push(`${at}.rank must be ${index + 1}`);
    if (fix.app && !appIds.has(fix.app)) errors.push(`${at}.app refers to unknown app "${fix.app}"`);
    const linked = fix.dutyIds.map((id) => byId.get(id));
    if (linked.some((duty) => !duty)) {
      errors.push(`${at}.dutyIds contains an unknown duty`);
      return;
    }
    const status = Math.min(...linked.map((duty) => STATUS_ORDER.indexOf(duty.legalStatus)));
    if (status < previous) errors.push(`${at} is ranked below a fix with a later legal status`);
    previous = Math.max(previous, status);
  });
}

// A technical question has no fixed list to come from, so its origin and outcome must both be recorded.
function checkTechnology({ audit, openQuestions, technicalQuestions, technologies }, { appIds, cited, dutyIds, errors, warnings }) {
  const pages = new Map(technologies.map(({ name, pages: read }) => [name, read.map(({ url }) => url)]));
  const allPages = new Set([...pages.values()].flat());
  const asked = new Set(technicalQuestions.map(({ questionId }) => questionId));
  const answered = new Set(cited.map(([, { questionId }]) => questionId));
  const open = new Set(openQuestions.map(({ questionId }) => questionId));

  for (const name of findDuplicates(technologies.map((entry) => entry.name))) errors.push(`technologies lists "${name}" more than once`);
  technologies.forEach((entry, index) => {
    const at = `technologies[${index}]`;
    for (const app of entry.apps) if (!appIds.has(app)) errors.push(`${at}.apps refers to unknown app "${app}"`);
    if (entry.pages.length === 0 && !entry.note) errors.push(`${at} has no pages, so note must say why`);
    if (entry.pages.length > 0 && entry.topicsNotChecked.includes('maintenance')) warnings.push(`${at} (${entry.name}) has no check of security support. Look for its release or support page`);
    if (entry.pages.some(({ checkedOn }) => checkedOn > audit.date)) errors.push(`${at} has a page checked after audit.date`);
  });

  for (const id of findDuplicates(technicalQuestions.map(({ questionId }) => questionId))) errors.push(`technicalQuestions uses ${id} more than once`);
  technicalQuestions.forEach((entry, index) => {
    const at = `technicalQuestions[${index}]`;
    if (!pages.has(entry.technology)) errors.push(`${at}.technology "${entry.technology}" is not in technologies`);
    else if (entry.url && !pages.get(entry.technology).includes(entry.url)) errors.push(`${at}.url is not a page listed under ${entry.technology}`);
    for (const id of entry.dutyIds) if (!dutyIds.has(id)) errors.push(`${at}.dutyIds contains unknown duty "${id}"`);
    if (!answered.has(entry.questionId) && !open.has(entry.questionId)) errors.push(`${entry.questionId} is neither cited as an answer nor listed in openQuestions`);
  });

  for (const id of new Set([...answered, ...open])) if (id?.startsWith('T') && !asked.has(id)) errors.push(`${id} is not in technicalQuestions`);
  for (const [at, { type, url }] of cited) {
    if (type === 'technical_documentation' && url && !allPages.has(url)) errors.push(`${at}.url is not a page listed in technologies`);
  }
}

// A patch release never changes the findings format, so its audits can be rebuilt by any other.
const RELEASE = VERSION.split('.').slice(0, 2).join('.');
const isSameRelease = (version) => /^\d+\.\d+\.\d+$/.test(version) && version.startsWith(`${RELEASE}.`);

function checkRules(findings, productRoot) {
  const errors = [];
  const warnings = [];
  const { audit, confirmation, duties, legalStatus } = findings;
  const apps = new Map(confirmation.apps.map((app) => [app.id, app]));
  const appIds = new Set(apps.keys());

  if (!isSameRelease(findings.skillVersion)) errors.push(`skillVersion must be "${VERSION}", or another ${RELEASE} version`);
  checkConfirmation(findings, errors);

  const commencement = new Map(legalStatus.map((entry) => [entry.provisions, entry.commencement]));
  for (const key of Object.keys(PROVISIONS)) if (!commencement.has(key)) errors.push(`legalStatus has no entry for ${key}`);
  for (const key of findDuplicates(legalStatus.map((entry) => entry.provisions))) errors.push(`legalStatus lists ${key} more than once`);

  const known = new Map(DUTIES.map((duty) => [duty.id, duty]));
  for (const { id } of DUTIES) if (!duties.some((duty) => duty.id === id)) errors.push(`duties has no entry for ${id}`);
  for (const id of findDuplicates(duties.map((duty) => duty.id))) errors.push(`duties lists ${id} more than once`);
  duties.forEach((duty, index) => {
    const definition = known.get(duty.id);
    if (!definition) {
      errors.push(`duties[${index}].id "${duty.id}" is not in duties.md`);
      return;
    }
    const date = commencement.get(definition.provisions);
    const expectedStatus = date === undefined ? null : getStatus(date, audit.date);
    checkDuty(duty, { at: duty.id, appIds, expectedStatus, errors });
    for (const app of findUncitedGaps(duty, apps)) warnings.push(`${duty.id} is a gap in ${app}, but no evidence cites a file there. Cite the line that shows it, unless only an answer or a search can`);
    if (confirmation.partial && duty.result === 'met') warnings.push(`${duty.id} is met in a partial audit. Check that it does not depend on a missing app`);
  });

  checkFixes(findings, appIds, errors);
  findings.dataMap.forEach((entry, index) => {
    for (const app of entry.apps) if (!appIds.has(app)) errors.push(`dataMap[${index}].apps refers to unknown app "${app}"`);
  });
  for (const list of ['lawyerQuestions', 'openQuestions']) {
    findings[list].forEach((entry, index) => {
      for (const id of entry.dutyIds) if (!known.has(id)) errors.push(`${list}[${index}].dutyIds contains unknown duty "${id}"`);
    });
  }

  const cited = [
    ...duties.flatMap((duty) => duty.evidence.map((entry, index) => [`${duty.id}.evidence[${index}]`, entry])),
    ...findings.transfers.flatMap((transfer, outer) => transfer.evidence.map((entry, index) => [`transfers[${outer}].evidence[${index}]`, entry])),
  ];
  for (const [at, entry] of cited) {
    const absent = EVIDENCE_FIELDS[entry.type].filter((field) => entry[field] === undefined);
    if (absent.length > 0) errors.push(`${at} is ${entry.type} evidence and needs ${absent.join(', ')}`);
    const problem = entry.file ? checkCitation(productRoot, entry) : null;
    if (problem) errors.push(`${at}.file ${problem}`);
  }

  checkTechnology(findings, { appIds, cited, dutyIds: known, errors, warnings });

  forEachString(findings, (value, at) => {
    if (/(^|\.)(date|checkedOn|lawCheckedOn|commencement)$/.test(at) && !isRealDate(value)) errors.push(`${at} is not a real date`);
  });
  const content = checkContent(findings);
  errors.push(...content.errors);
  warnings.push(...content.warnings);
  if (audit.lawCheckedOn > audit.date) errors.push('audit.lawCheckedOn is after audit.date');
  return { errors, warnings };
}

export function validate(findings, schema, productRoot) {
  const errors = checkSchema(schema, findings);
  return errors.length > 0 ? { errors, warnings: [] } : checkRules(findings, productRoot);
}
