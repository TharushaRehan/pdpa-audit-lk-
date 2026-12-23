import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DUTIES, getStatus, ITEMISED_DUTIES, VERSION } from '../skills/pdpa-audit-lk/scripts/lib/duties.mjs';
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
  return { root, input: path.join(root, folder, 'findings.json'), output: path.join(root, folder, 'report.pdf') };
}

const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const duty = (findings, id) => findings.duties.find((entry) => entry.id === id);

test('accepts the sample and writes only the report', async (t) => {
  const { root, input, output } = createProduct(t);
  const before = readdirSync(root, { recursive: true }).sort();
  assert.equal(run(input, '--check').status, 0);
  assert.equal(existsSync(output), false);

  const result = run(input);
  assert.equal(result.status, 0, result.stderr);
  const after = readdirSync(root, { recursive: true }).sort();
  assert.deepEqual(after.filter((name) => !before.includes(name)), [path.relative(root, output)]);
  const pdf = await PDFDocument.load(readFileSync(output), { updateMetadata: false });
  assert.equal(pdf.getTitle(), 'PDPA gap assessment: Sample Clinic');
  assert.ok(pdf.getPageCount() > 5);
});

test('produces the same file from the same findings', async () => {
  assert.deepEqual(await renderReport(createFindings()), await renderReport(createFindings()));
});

test('renders long, empty and non-Latin content', async () => {
  const findings = createFindings();
  duty(findings, 'D9').explanation = 'word '.repeat(6000);
  duty(findings, 'D9').byApp = [{ app: 'api', result: 'cant_verify', note: `${'path/'.repeat(900)}\n${'note '.repeat(2500)}` }];
  findings.confirmation.answer = 'ඔව්, සියල්ල මෙහි ඇත \u0007\t→';
  findings.confirmation.missingApps[0].name = 'x'.repeat(5000);
  Object.assign(findings, { dataMap: [], transfers: [], lawyerQuestions: [], fixes: [], instruments: [] });
  assert.ok((await renderReport(findings)).length > 1000);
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
  'a hidden gap in an app': [(f) => { duty(f, 'D10').result = 'cant_verify'; }, /must be gap or partly_met/],
  'the wrong legal status': [(f) => { duty(f, 'D10').legalStatus = 'in_force'; }, /D10\.legalStatus must be starts_later/],
  'missing notice items': [(f) => { duty(f, 'D11.1').items.pop(); }, /must list \(a\) to \(m\)/],
  'a gap without a fix': [(f) => { f.fixes.pop(); }, /D16 is gap but has no entry/],
  'fixes ranked against legal status': [(f) => { f.fixes.unshift(f.fixes.pop()); f.fixes.forEach((fix, i) => { fix.rank = i + 1; }); }, /ranked below/],
  'a partial audit that was not accepted': [(f) => { f.confirmation.partialAccepted = false; }, /partialAccepted must be true/],
  'missing apps not marked as partial': [(f) => { f.confirmation.partial = false; }, /partial must be true/],
  'an unknown app': [(f) => { duty(f, 'D10').byApp[0].app = 'nope'; }, /unknown app "nope"/],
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
    const { input, output } = createProduct(t, findings);
    const result = run(input);
    assert.equal(result.status, 1, secret);
    assert.match(result.stderr, /D10|duties\[\d+\]/);
    assert.doesNotMatch(result.stderr + result.stdout, /CANARY/);
    assert.equal(existsSync(output), false);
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
  const { root, input, output } = createProduct(t);
  symlinkSync(path.join(root, 'target.pdf'), output);
  assert.match(run(input).stderr, /not a regular file/);
  assert.equal(existsSync(path.join(root, 'target.pdf')), false);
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
  const library = createHash('sha256').update(readFileSync(new URL('scripts/vendor/pdf-lib.min.mjs', SKILL))).digest('hex');
  assert.ok(readSkill('scripts/vendor/LICENSES.txt').includes(library));
});

test('warns when an app is a gap but nothing in it is cited', (t) => {
  const { root } = createProduct(t);
  const findings = createFindings();
  const count = () => validate(findings, schema, root).warnings.filter((warning) => /D16 is a gap in api/.test(warning)).length;
  assert.equal(count(), 0);
  duty(findings, 'D16').evidence = [{ type: 'code', file: 'mobile/src/signup.tsx', line: 1, description: 'The delete button.' }];
  assert.equal(count(), 1);
});
