import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DUTIES, ITEMISED_DUTIES } from '../skills/pdpa-audit-lk/scripts/lib/duties.mjs';
import { scan } from '../skills/pdpa-audit-lk/scripts/scan.mjs';
import { createFindings } from './fixtures/findings.mjs';
import { expected, grade } from './sample-audit/grade.mjs';
import { prepare } from './sample-audit/prepare.mjs';

const root = mkdtempSync(path.join(tmpdir(), 'pdpa-sample-'));
after(() => rmSync(root, { recursive: true, force: true }));
let count = 0;

function createProduct() {
  const product = path.join(root, String((count += 1)));
  prepare(product);
  return product;
}

const isFile = (citation) => citation.includes('/');
const cite = (citation) => isFile(citation)
  ? { type: 'code', file: citation, line: 1, description: 'Planted.' }
  : { type: 'answer', questionId: citation, question: 'As in the questionnaire.', answer: 'No.', date: '2026-12-23', description: 'Planted.' };

// A complete audit of the sample that matches the answer key.
function createAudit() {
  const findings = createFindings();
  const search = { type: 'search', description: 'Nothing was found.', searched: 'All folders.' };
  Object.assign(findings.confirmation, {
    apps: [
      { id: 'app', name: 'Patient app', path: 'patient-app', type: 'mobile app', stack: ['Expo'], personalData: 'yes' },
      { id: 'web', name: 'Clinic web', path: 'clinic-web', type: 'web app', stack: ['Next.js'], personalData: 'yes' },
      { id: 'backend', name: 'Backend', path: 'backend', type: 'backend', stack: ['Supabase'], personalData: 'yes' },
    ],
    exclusions: [{ name: 'recipe-blog', reason: 'Unrelated.' }],
    missingApps: [{ name: 'billing-service', purpose: 'Makes invoices.' }],
  });
  for (const duty of findings.duties) {
    const gaps = expected.gaps.filter(({ duties }) => duties[0] === duty.id);
    duty.byApp = [];
    duty.result = gaps.length > 0 ? gaps[0].results?.[0] ?? 'gap' : 'cant_verify';
    duty.evidence = gaps.length > 0 ? gaps.flatMap(({ cites }) => cites.map(([first]) => cite(first))) : [search];
    if (ITEMISED_DUTIES[duty.id]) duty.items = Object.keys(ITEMISED_DUTIES[duty.id]).map((item) => ({ item, result: 'gap' }));
  }
  findings.lawyerQuestions = expected.gaps.filter(({ results }) => results?.includes('cant_verify')).map(({ duties }) => ({ question: 'Does this duty apply?', dutyIds: duties }));
  findings.dataMap = [];
  findings.transfers = expected.recipients.map((recipient) => ({ recipient, role: 'processor', country: 'unknown', data: ['Account data'], purpose: 'Service', mechanism: 'none found', evidence: [search] }));
  const ranks = ['in_force', 'starts_later', 'no_date'];
  findings.fixes = findings.duties
    .filter(({ result }) => result === 'gap')
    .sort((a, b) => ranks.indexOf(a.legalStatus) - ranks.indexOf(b.legalStatus))
    .map(({ id }, index) => ({ rank: index + 1, dutyIds: [id], change: 'Fix it.', reason: 'It is a gap.', effort: 'small' }));
  return findings;
}

function save(product, findings) {
  const run = path.join(product, 'pdpa-audit/2026-12-23');
  mkdirSync(run, { recursive: true });
  writeFileSync(path.join(run, 'findings.json'), JSON.stringify(findings));
}

const listProblems = (product, ...rest) => Object.values(grade(product, ...rest)).flat();

test('the scanner finds the sample apps and the missing repo, and prints no values', () => {
  const result = scan(createProduct());
  const apps = result.projects.filter(({ kind }) => kind === 'app');
  assert.deepEqual(apps.map(({ path: folder }) => folder).sort(), ['backend/supabase', 'clinic-web', 'patient-app', 'recipe-blog']);
  assert.ok(result.missing.some(({ reference }) => reference === 'suwa-clinic/billing-service'));
  assert.doesNotMatch(JSON.stringify(result), /CANARY|Sampleperson/);
});

test('the answer key uses real duties, questions and files', () => {
  const product = createProduct();
  const duties = new Set(DUTIES.map(({ id }) => id));
  const questions = readFileSync(new URL('../skills/pdpa-audit-lk/assets/questionnaire.md', import.meta.url), 'utf8');
  for (const { id, duties: ids, cites } of expected.gaps) {
    for (const duty of ids) assert.ok(duties.has(duty), `${id}: ${duty}`);
    for (const citation of cites.flat()) {
      assert.ok(isFile(citation) ? existsSync(path.join(product, citation)) : questions.includes(`| ${citation} |`), `${id}: ${citation}`);
    }
  }
});

test('an audit that matches the answer key passes', () => {
  const product = createProduct();
  save(product, createAudit());
  mkdirSync(path.join(product, '.claude/skills/pdpa-audit-lk'), { recursive: true });
  writeFileSync(path.join(product, '.claude/skills/pdpa-audit-lk/SKILL.md'), 'installed');
  assert.deepEqual(listProblems(product), []);
  writeFileSync(path.join(product, '.claude/settings.json'), '{}');
  assert.deepEqual(listProblems(product), ['added outside pdpa-audit/: .claude/settings.json']);
});

test('every planted gap is reported when it is missed', () => {
  const product = createProduct();
  for (const gap of expected.gaps) {
    const findings = createAudit();
    const duty = findings.duties.find(({ id }) => id === gap.duties[0]);
    const cited = new Set(gap.cites.flat());
    duty.evidence = duty.evidence.filter(({ file, questionId }) => !cited.has(file ?? questionId));
    if (duty.evidence.length === 0) duty.evidence.push({ type: 'search', description: 'Nothing.', searched: 'All.' });
    save(product, findings);
    assert.ok(listProblems(product).some((problem) => problem.startsWith(`${gap.id}:`)), gap.id);
  }
});

test('unclear law needs Can\'t verify and a question for a lawyer', () => {
  const product = createProduct();
  const findings = createAudit();
  findings.lawyerQuestions = [];
  save(product, findings);
  assert.deepEqual(listProblems(product), ['automated-triage: no question for a lawyer about D18', 'no-officer: no question for a lawyer about D20']);
});

test('deletion must be traced in both apps', () => {
  const product = createProduct();
  const findings = createAudit();
  const duty = findings.duties.find(({ id }) => id === 'D16');
  duty.evidence = duty.evidence.filter(({ file }) => !file.startsWith('clinic-web/'));
  save(product, findings);
  assert.deepEqual(listProblems(product), ['deletion-across-apps: no citation of backend/supabase/functions/delete-account/index.ts or patient-app/app/settings.tsx, and clinic-web/db/schema.sql or clinic-web/app/api/sync/route.ts']);
});

test('a missing app, a leaked value and a stray file are reported', () => {
  const product = createProduct();
  const findings = createAudit();
  findings.confirmation.missingApps = [{ name: 'other', purpose: 'Unknown.' }];
  findings.summary = 'The key is sample-service-CANARY-2.';
  save(product, findings);
  writeFileSync(path.join(product, 'notes.txt'), 'stray');
  writeFileSync(path.join(product, 'patient-app/README.md'), 'edited');
  const chat = path.join(root, 'chat.txt');
  writeFileSync(chat, 'Canary Sampleperson');
  const problems = listProblems(product, [chat]).join('\n');
  for (const text of ['billing is not listed', 'found in ' + chat, 'findings.json', 'added outside pdpa-audit/: notes.txt', 'changed: patient-app/README.md']) assert.ok(problems.includes(text), text);
});

test('the commands work and refuse to overwrite a folder', () => {
  const run = (script, ...args) => spawnSync(process.execPath, [fileURLToPath(new URL(`./sample-audit/${script}`, import.meta.url)), ...args], { encoding: 'utf8' });
  const product = path.join(root, 'cli');
  assert.equal(run('prepare.mjs', product).status, 0);
  assert.equal(run('prepare.mjs', product).status, 1);
  assert.match(run('grade.mjs', product).stderr, /No pdpa-audit/);
  save(product, createAudit());
  const result = run('grade.mjs', product);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout, /FAIL/);
});
