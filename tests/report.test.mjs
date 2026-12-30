import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DUTIES, getStatus, ITEMISED_DUTIES, VERSION } from '../skills/pdpa-audit-lk/scripts/lib/duties.mjs';
import { renderPage } from '../skills/pdpa-audit-lk/scripts/lib/page.mjs';
import { renderReport } from '../skills/pdpa-audit-lk/scripts/lib/report.mjs';
import { validate } from '../skills/pdpa-audit-lk/scripts/lib/validate.mjs';
import { PDFDocument } from '../skills/pdpa-audit-lk/scripts/vendor/pdf-lib.min.mjs';
import { createFindings, schema, sourceFiles } from './fixtures/findings.mjs';

const SKILL = new URL('../skills/pdpa-audit-lk/', import.meta.url);
const SCRIPT = fileURLToPath(new URL('scripts/build-report.mjs', SKILL));
const readSkill = (name) => readFileSync(new URL(name, SKILL), 'utf8');

function createProduct(t, findings = createFindings(), folder = 'pdpa-audit/2026-12-23') {
  const root = mkdtempSync(path.join(tmpdir(), 'pdpa-report-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const files = { ...sourceFiles, [`${folder}/findings.json`]: typeof findings === 'string' ? findings : JSON.stringify(findings) };
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    writeFileSync(path.join(root, name), content);
  }
  return { root, input: path.join(root, folder, 'findings.json'), output: path.join(root, folder, 'report.pdf'), page: path.join(root, folder, 'report.html') };
}

const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const duty = (findings, id) => findings.duties.find((entry) => entry.id === id);

test('accepts the sample and writes only the reports', async (t) => {
  const { root, input, output, page } = createProduct(t);
  const before = readdirSync(root, { recursive: true }).sort();
  assert.equal(run(input, '--check').status, 0);
  assert.equal(existsSync(output), false);

  const result = run(input);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Readiness score: 3 out of 100\. 25 of 30 duties could not be verified/);
  const after = readdirSync(root, { recursive: true }).sort();
  assert.deepEqual(after.filter((name) => !before.includes(name)), [page, output].map((file) => path.relative(root, file)));
  const pdf = await PDFDocument.load(readFileSync(output), { updateMetadata: false });
  assert.equal(pdf.getTitle(), 'PDPA gap assessment: Sample Clinic');
  assert.ok(pdf.getPageCount() > 5);
  assert.equal(pdf.getPage(0).node.Annots().size(), DUTIES.length, 'every duty on the cover is a link');
});

test('the cover stays on one page when there are notices and long fixes', async () => {
  const findings = createFindings();
  findings.confirmation.missingApps = Array.from({ length: 6 }, (_, index) => ({ name: `Missing service ${index}`, purpose: 'Unknown.' }));
  findings.audit.liveCheckCompleted = false;
  for (const fix of findings.fixes) fix.reason = 'Any signed-in user can read health data about others. '.repeat(3);
  const pdf = await PDFDocument.load(await renderReport(findings));
  // The contents page links to the sections. Only it and the cover have more than a few links.
  assert.ok(pdf.getPage(1).node.Annots()?.size() > 10, 'the contents page follows the cover');
});

test('the contents stay on one page when most duties have a gap', async () => {
  const findings = createFindings();
  for (const entry of findings.duties.slice(0, 20)) if (entry.result === 'cant_verify') entry.result = 'gap';
  const pdf = await PDFDocument.load(await renderReport(findings));
  assert.ok(pdf.getPage(1).node.Annots().size() > 35);
  assert.equal(pdf.getPage(2).node.Annots()?.size() ?? 0, 0, 'the summary follows the contents');
});

test('accepts findings from the same minor version only', (t) => {
  const [major, minor, patch] = VERSION.split('.').map(Number);
  const check = (skillVersion) => run(createProduct(t, { ...createFindings(), skillVersion }).input, '--check').status;
  for (const version of [`${major}.${minor}.0`, `${major}.${minor}.${patch + 1}`]) assert.equal(check(version), 0, version);
  for (const version of ['1.0.0', `${major}.${minor + 1}.0`, `${major}.${minor}0.1`, `${major + 1}.${minor}.0`, `${major}.${minor}`, `${major}.${minor}.x`]) assert.equal(check(version), 1, version);
});

test('warns when security support was not checked', (t) => {
  const { root } = createProduct(t);
  const findings = createFindings();
  findings.technologies[0].topicsNotChecked = ['maintenance'];
  assert.match(validate(findings, schema, root).warnings.join('\n'), /Supabase\) has no check of security support/);
});

test('produces the same file from the same findings', async () => {
  assert.deepEqual(await renderReport(createFindings()), await renderReport(createFindings()));
  assert.equal(renderPage(createFindings()), renderPage(createFindings()));
});

test('renders long, empty and non-Latin content', async () => {
  const findings = createFindings();
  duty(findings, 'D9').explanation = 'word '.repeat(6000);
  duty(findings, 'D9').byApp = [{ app: 'api', result: 'cant_verify', note: `${'path/'.repeat(900)}\n${'note '.repeat(2500)}` }];
  findings.confirmation.answer = 'ඔව්, සියල්ල මෙහි ඇත \u0007\t→';
  findings.confirmation.missingApps[0].name = 'x'.repeat(5000);
  Object.assign(findings, { dataMap: [], transfers: [], lawyerQuestions: [], openQuestions: [], fixes: [], instruments: [], technologies: [], technicalQuestions: [] });
  assert.ok((await renderReport(findings)).length > 1000);
  assert.ok(renderPage(findings).includes('ඔව්, සියල්ල මෙහි ඇත'));
});

test('the web page shows every duty and fix, and its links work', () => {
  const findings = createFindings();
  const page = renderPage(findings);
  const ids = [...page.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, target] of page.matchAll(/href="([^"]+)"/g)) assert.ok(target.startsWith('#') && ids.includes(target.slice(1)), target);
  for (const { id } of DUTIES) assert.ok(ids.includes(`duty-${id.replace('.', '-')}`), id);
  for (const { change, doneWhen, risk, steps } of findings.fixes) {
    for (const text of [change, risk.note, ...steps, ...doneWhen]) assert.ok(page.includes(text.replaceAll("'", '&#39;')), text);
  }
  for (const { question, reason } of findings.technicalQuestions) assert.ok(page.includes(question) && page.includes(reason), question);
  assert.doesNotMatch(page, /undefined|\[object|>null</);
});

test('the web page escapes findings and allows nothing from elsewhere', () => {
  const attack = '"><script>alert(1)</script><img src=x onerror=alert(1)>';
  const poison = (value) => {
    if (Array.isArray(value)) return value.map(poison);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, poison(entry)]));
    return typeof value === 'string' && / /.test(value) ? value + attack : value;
  };
  const page = renderPage(poison(createFindings()));
  assert.ok(page.includes('&lt;script&gt;alert(1)'));
  assert.doesNotMatch(page, /<img|<script>alert/);
  assert.equal(page.match(/<script/g).length, 1);
  const [, policy] = page.match(/Content-Security-Policy" content="([^"]+)"/);
  assert.match(policy, /default-src &#39;none&#39;/);
  assert.doesNotMatch(policy, /unsafe|https?:/);
  for (const tag of ['style', 'script']) {
    const [, content] = page.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
    assert.ok(policy.includes(createHash('sha256').update(content).digest('base64')), tag);
  }
});

const REJECTED = {
  'a missing duty': [(f) => f.duties.pop(), /duties has no entry for D27/],
  'a repeated duty': [(f) => f.duties.push(f.duties[0]), /lists D5\.1 more than once/],
  'a finding without evidence': [(f) => { duty(f, 'D10').evidence = []; }, /evidence needs at least 1/],
  'a finding without a section': [(f) => { duty(f, 'D10').law = []; }, /law needs at least 1/],
  'a citation to a missing file': [(f) => { duty(f, 'D10').evidence[0].file = 'api/none.sql'; }, /file does not exist/],
  'a citation past the end of a file': [(f) => { duty(f, 'D10').evidence[0].line = 900; }, /fewer than 900 lines/],
  'a citation outside the product': [(f) => { duty(f, 'D10').evidence[0].file = '../x'; }, /inside the product folder/],
  'code evidence without a line': [(f) => { delete duty(f, 'D10').evidence[0].line; }, /needs line/],
  'met while an app has a gap': [(f) => { duty(f, 'D10').result = 'met'; }, /D10 cannot be met/],
  'met on absence alone': [(f) => { duty(f, 'D7').result = 'met'; }, /missing evidence is never met/],
  'a gap shown by documentation alone': [(f) => { duty(f, 'D10').evidence = [duty(f, 'D10').evidence[1]]; }, /rests on technical documentation alone/],
  'met on documentation alone': [(f) => { Object.assign(duty(f, 'D7'), { result: 'met', evidence: [duty(f, 'D10').evidence[1]] }); }, /D7 cannot be met without evidence from the product/],
  'a documentation page that was not listed': [(f) => { duty(f, 'D10').evidence[1].url = 'https://example.com/post'; }, /not a page listed in technologies/],
  'a documentation address with a query': [(f) => { f.technologies[0].pages[0].url += '?q=clinic'; }, /url does not match/],
  'a technology with no pages and no reason': [(f) => { delete f.technologies[1].note; }, /has no pages, so note must say why/],
  'a technology in an unknown app': [(f) => { f.technologies[0].apps = ['nope']; }, /technologies\[0\]\.apps refers to unknown app/],
  'a page read after the audit': [(f) => { f.technologies[0].pages[0].checkedOn = '2026-12-24'; }, /checked after audit\.date/],
  'a technical question with no outcome': [(f) => { f.openQuestions = f.openQuestions.filter(({ questionId }) => questionId !== 'T2'); }, /T2 is neither cited as an answer nor listed/],
  'an answer to a technical question that was not recorded': [(f) => { f.technicalQuestions.shift(); }, /T1 is not in technicalQuestions/],
  'a technical question about an unlisted technology': [(f) => { f.technicalQuestions[0].technology = 'Redis'; }, /"Redis" is not in technologies/],
  'a technical question without a reason': [(f) => { delete f.technicalQuestions[0].reason; }, /technicalQuestions\[0\]\.reason is missing/],
  'a hidden gap in an app': [(f) => { duty(f, 'D10').result = 'cant_verify'; }, /must be gap or partly_met/],
  'the wrong legal status': [(f) => { duty(f, 'D10').legalStatus = 'in_force'; }, /D10\.legalStatus must be starts_later/],
  'missing notice items': [(f) => { duty(f, 'D11.1').items.pop(); }, /must list \(a\) to \(m\)/],
  'a gap without a fix': [(f) => { f.fixes.pop(); }, /D16 is gap but has no entry/],
  'a fix without steps': [(f) => { f.fixes[0].steps = []; }, /fixes\[0\]\.steps needs at least 1/],
  'a fix without a risk': [(f) => { delete f.fixes[0].risk; }, /fixes\[0\]\.risk is missing/],
  'fixes ranked against legal status': [(f) => { f.fixes.unshift(f.fixes.pop()); f.fixes.forEach((fix, i) => { fix.rank = i + 1; }); }, /ranked below/],
  'a partial audit that was not accepted': [(f) => { f.confirmation.partialAccepted = false; }, /partialAccepted must be true/],
  'missing apps not marked as partial': [(f) => { f.confirmation.partial = false; }, /partial must be true/],
  'an unknown app': [(f) => { duty(f, 'D10').byApp[0].app = 'nope'; }, /unknown app "nope"/],
  'an open question about an unknown duty': [(f) => { f.openQuestions[0].dutyIds = ['D99']; }, /openQuestions\[0\]\.dutyIds contains unknown duty "D99"/],
  'an open question without its ID': [(f) => { delete f.openQuestions[0].questionId; }, /openQuestions\[0\]\.questionId is missing/],
  'no list of open questions': [(f) => { delete f.openQuestions; }, /openQuestions is missing/],
  'a changed disclaimer': [(f) => { f.disclaimer = 'Certified compliant.'; }, /disclaimer must be/],
  'an unknown field': [(f) => { f.score = 90; }, /score is not a known field/],
  'an impossible date': [(f) => { f.audit.date = '2026-02-30'; }, /audit\.date is not a real date/],
};
for (const [name, [change, expected]] of Object.entries(REJECTED)) {
  test(`rejects ${name}`, (t) => {
    const { root } = createProduct(t);
    const findings = createFindings();
    change(findings);
    assert.match(validate(findings, schema, root).errors.join('\n'), expected);
  });
}

test('rejects secrets without repeating them', (t) => {
  const secrets = [
    `sk_${'live'}_CANARY1234567890`,
    `postgres://admin:CANARYpass@db.lk/x`,
    `STRIPE_SECRET_KEY=CANARY12345`,
    `ghp_${'CANARY'.repeat(6)}`,
    `-----BEGIN RSA ${'PRIVATE'} KEY-----CANARY`,
  ];
  for (const secret of secrets) {
    const findings = createFindings();
    duty(findings, 'D10').evidence[0].description = `Found ${secret} here`;
    const { input, output, page } = createProduct(t, findings);
    const result = run(input);
    assert.equal(result.status, 1, secret);
    assert.match(result.stderr, /D10|duties\[\d+\]/);
    assert.doesNotMatch(result.stderr + result.stdout, /CANARY/);
    assert.equal(existsSync(output) || existsSync(page), false);
  }
});

test('allows setting names and warns about personal data', (t) => {
  const { root } = createProduct(t);
  const findings = createFindings();
  duty(findings, 'D10').explanation = 'STRIPE_SECRET_KEY is set in api/.env. Contact someone@mail.lk.';
  const { errors, warnings } = validate(findings, schema, root);
  assert.deepEqual(errors, []);
  assert.ok(warnings.some((warning) => /email address/.test(warning) && !/someone/.test(warning)));
});

test('refuses to write anywhere but the audit folder', (t) => {
  assert.match(run(createProduct(t, createFindings(), 'elsewhere/2026-12-23').input).stderr, /must be pdpa-audit/);
  const { root, input, output, page } = createProduct(t);
  symlinkSync(path.join(root, 'target.pdf'), output);
  assert.match(run(input).stderr, /not a regular file/);
  assert.equal(existsSync(path.join(root, 'target.pdf')), false);
  assert.equal(existsSync(page), false);
});

test('does not echo malformed input', (t) => {
  const result = run(createProduct(t, '{ "key": CANARY').input);
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, /CANARY/);
});

test('works out legal status from the audit date', () => {
  assert.equal(getStatus('2027-01-01', '2026-12-31'), 'starts_later');
  assert.equal(getStatus('2027-01-01', '2027-01-01'), 'in_force');
  assert.equal(getStatus(null, '2030-01-01'), 'no_date');
});

test('code, references and package agree', () => {
  const duties = readSkill('references/duties.md');
  const headings = [...duties.matchAll(/^### (D[\d.]+) (.+)$/gm)].map(([, id, title]) => [id, title]);
  assert.deepEqual(DUTIES.map(({ id, title }) => [id, title]), headings);
  for (const [id, letters] of Object.entries(ITEMISED_DUTIES).map(([key, items]) => [key, Object.keys(items).join('')])) {
    const section = duties.split(`### ${id} `)[1].split('\n### ')[0];
    assert.equal([...section.matchAll(/^ {2}- \(([a-z])\)/gm)].map((match) => match[1]).join(''), letters);
  }
  const skill = readSkill('SKILL.md');
  assert.ok(skill.includes(`> ${schema.properties.disclaimer.const}`));
  assert.ok(skill.includes(`\`skillVersion\` is \`${VERSION}\``));
  assert.equal(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version, VERSION);
  assert.ok(readFileSync(new URL('sample-audit/README.md', import.meta.url), 'utf8').includes(`pdpa-audit-lk-${VERSION}.tgz`));
  const library = createHash('sha256').update(readFileSync(new URL('scripts/vendor/pdf-lib.min.mjs', SKILL))).digest('hex');
  assert.ok(readSkill('scripts/vendor/LICENSES.txt').includes(library));
  for (const name of readdirSync(new URL('scripts/vendor/fonts/', SKILL)).filter((file) => file.endsWith('.ttf'))) {
    const digest = createHash('sha256').update(readFileSync(new URL(`scripts/vendor/fonts/${name}`, SKILL))).digest('hex');
    assert.ok(readSkill('scripts/vendor/LICENSES.txt').includes(`SHA-256 of ${name}: ${digest}`), name);
  }
});

test('warns when an app is a gap but nothing in it is cited', (t) => {
  const { root } = createProduct(t);
  const findings = createFindings();
  const count = () => validate(findings, schema, root).warnings.filter((warning) => /D16 is a gap in api/.test(warning)).length;
  assert.equal(count(), 0);
  duty(findings, 'D16').evidence = [{ type: 'code', file: 'mobile/src/signup.tsx', line: 1, description: 'The delete button.' }];
  assert.equal(count(), 1);
});
