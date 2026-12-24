import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { renderDocument, renderMarkdown, validateDocument } from '../skills/pdpa-audit-lk/scripts/lib/document.mjs';
import { PDFDocument } from '../skills/pdpa-audit-lk/scripts/vendor/pdf-lib.min.mjs';
import { createFindings, sourceFiles } from './fixtures/findings.mjs';
import { createProductDocument, productSchema } from './fixtures/product.mjs';

const SCRIPT = fileURLToPath(new URL('../skills/pdpa-audit-lk/scripts/build-document.mjs', import.meta.url));
const FOLDER = 'pdpa-audit/2026-12-23';
const findings = createFindings();
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

function createFolder(t, document = createProductDocument(findings)) {
  const root = mkdtempSync(path.join(tmpdir(), 'pdpa-document-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const files = { ...sourceFiles, [`${FOLDER}/findings.json`]: JSON.stringify(findings), [`${FOLDER}/product.json`]: JSON.stringify(document) };
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    writeFileSync(path.join(root, name), content);
  }
  return { root, input: path.join(root, FOLDER, 'product.json'), markdown: path.join(root, FOLDER, 'product-document.md') };
}

test('writes only the two documents', async (t) => {
  const { root, input } = createFolder(t);
  const list = () => readdirSync(root, { recursive: true }).sort();
  const before = list();
  assert.equal(run(input, '--check').status, 0);
  assert.deepEqual(list(), before);
  const result = run(input);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(list().filter((name) => !before.includes(name)), [`${FOLDER}/product-document.md`, `${FOLDER}/product-document.pdf`]);
  const pdf = await PDFDocument.load(readFileSync(path.join(root, FOLDER, 'product-document.pdf')), { updateMetadata: false });
  assert.equal(pdf.getTitle(), 'Product document: Sample Clinic');
});

test('does not replace an edited document unless told to', (t) => {
  const { input, markdown } = createFolder(t);
  writeFileSync(markdown, 'edited');
  const result = run(input);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /may have been edited/);
  assert.equal(readFileSync(markdown, 'utf8'), 'edited');
  assert.equal(run(input, '--replace').status, 0);
  assert.notEqual(readFileSync(markdown, 'utf8'), 'edited');
});

test('marks unanswered facts and lists them', () => {
  const markdown = renderMarkdown(createProductDocument(findings), findings);
  assert.match(markdown, /\| Business model \| To be completed \|/);
  const open = markdown.split('Points to complete')[1];
  for (const point of ['Online payment is planned.', 'Business model', 'Lawful basis for Symptoms', 'How long Symptoms is kept', 'Agreement with Supabase', 'Who is responsible for Data requests']) {
    assert.ok(open.includes(`- ${point}`), point);
  }
});

test('escapes text that would change the Markdown', () => {
  const document = createProductDocument(findings);
  document.users[0].use = 'a | b\n<script>';
  assert.ok(renderMarkdown(document, findings).includes('a \\| b<br>\\<script\\>'));
});

test('renders the same PDF twice, and handles empty sections', async () => {
  const document = createProductDocument(findings);
  Object.assign(document, { processes: [], data: [], vendors: [], responsibilities: [], openPoints: [] });
  assert.deepEqual(await renderDocument(document, findings), await renderDocument(document, findings));
});

const REJECTED = {
  'an unanswered field that is left out': [(d) => { delete d.product.owner; }, /product\.owner is missing/],
  'an empty answer': [(d) => { d.overview = ' '; }, /overview must not be empty/],
  'a confirmed app left out': [(d) => { d.apps.pop(); }, /which the user confirmed/],
  'an unknown app': [(d) => { d.users[0].apps = ['Nope']; }, /unknown app "Nope"/],
  'another product name': [(d) => { d.product.name = 'Other'; }, /must match findings/],
  'a secret': [(d) => { d.vendors[0].service = `sk_${'live'}_CANARY1234567890`; }, /vendors\[0\]\.service appears to contain an API key/],
};
for (const [name, [change, expected]] of Object.entries(REJECTED)) {
  test(`rejects ${name}`, (t) => {
    const document = createProductDocument(findings);
    change(document);
    assert.match(validateDocument(document, productSchema, findings).errors.join('\n'), expected);
    const { input, markdown } = createFolder(t, document);
    const result = run(input);
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stderr, /CANARY/);
    assert.equal(existsSync(markdown), false);
  });
}
