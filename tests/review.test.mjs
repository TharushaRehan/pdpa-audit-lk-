import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildReview, parseMarkdown, readQuestions } from '../review/build-review.mjs';
import { DUTIES } from '../skills/pdpa-audit-lk/scripts/lib/duties.mjs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const { body, file } = buildReview();
const xml = body.join('');
const text = xml.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

test('gives every duty its own answer box', () => {
  for (const { id, title } of DUTIES) {
    const section = xml.split(`>${id} ${title}</w:t>`);
    assert.equal(section.length, 2, id);
    assert.ok(section[1].split('w:val="Heading')[0].includes('Your view'), id);
  }
});

test('includes every line of the duties', () => {
  const omitted = ['Contents', 'Questions for a lawyer'];
  let title = '';
  for (const block of parseMarkdown(read('skills/pdpa-audit-lk/references/duties.md'))) {
    if (block.type === 'heading') title = block.text;
    if (block.type === 'table' || omitted.includes(title) || title === 'Duties') continue;
    assert.ok(text.includes(block.text), block.text);
  }
});

test('asks every open question', () => {
  const sources = [['skills/pdpa-audit-lk/references/duties.md', 'Questions for a lawyer'], ['skills/pdpa-audit-lk/references/transfers.md', 'Questions for a lawyer'], ['review/questions.md', 'Questions about the tool']];
  for (const [name, title] of sources) {
    const questions = readQuestions(read(name), title);
    assert.ok(questions.length > 5, name);
    for (const question of questions) assert.ok(text.includes(question), question);
  }
});

test('produces the same file from the same text', () => {
  assert.deepEqual(buildReview().file, file);
  assert.equal(file.subarray(0, 2).toString(), 'PK');
});
