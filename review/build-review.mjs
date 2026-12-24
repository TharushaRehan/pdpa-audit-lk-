#!/usr/bin/env node
// Builds review/legal-review.docx, a form for a lawyer, from the skill's reference files.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { choices, createDocx, heading, pageBreak, paragraph, table } from './docx.mjs';

const REFERENCES = '../skills/pdpa-audit-lk/references/';
const SOURCES = { duties: `${REFERENCES}duties.md`, transfers: `${REFERENCES}transfers.md`, status: `${REFERENCES}legal-status.md`, tool: './questions.md' };
const OUTPUT = fileURLToPath(new URL('./legal-review.docx', import.meta.url));
const OMITTED = new Set(['Contents', 'Questions for a lawyer', 'Live check']);
const ANSWER_HEIGHT = 900;

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const cleanText = (text) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, '').trim();

export function parseMarkdown(text) {
  const blocks = [];
  for (const line of text.split('\n')) {
    const title = line.match(/^(#+) (.+)$/);
    const bullet = line.match(/^( *)- (.+)$/);
    if (title) blocks.push({ type: 'heading', level: title[1].length, text: cleanText(title[2]) });
    else if (bullet) blocks.push({ type: 'bullet', level: bullet[1].length / 2, text: cleanText(bullet[2]) });
    else if (line.startsWith('|')) {
      const cells = line.split('|').slice(1, -1).map(cleanText);
      if (blocks.at(-1)?.type !== 'table') blocks.push({ type: 'table', rows: [] });
      if (!cells.every((cell) => /^-+$/.test(cell))) blocks.at(-1).rows.push(cells);
    } else if (line.trim()) blocks.push({ type: 'text', text: cleanText(line) });
    else blocks.push({ type: 'gap' });
  }
  return blocks.filter((block) => block.type !== 'gap');
}

// Splits at every heading below the title, keeping each heading with its own text only.
function splitSections(blocks) {
  const sections = [];
  for (const block of blocks) {
    if (block.type === 'heading') sections.push({ title: block.text, level: block.level, blocks: [] });
    else sections.at(-1)?.blocks.push(block);
  }
  return sections;
}

export const readQuestions = (text, title) => splitSections(parseMarkdown(text)).find((section) => section.title === title).blocks.filter(({ type }) => type === 'bullet').map((block) => block.text);

// Widens a column with its longest cell, within limits.
const measureColumns = (rows) => rows[0].map((_, column) => Math.min(30, Math.max(8, ...rows.map((row) => row[column].length))));

const render = (block) => {
  if (block.type === 'bullet') return paragraph(block.text, { level: block.level });
  if (block.type === 'table') return table(measureColumns(block.rows), block.rows);
  return paragraph(block.text);
};

const responseBox = () => table([1, 5], [
  ['Your view', choices(['Correct', 'Needs changes', 'Wrong', 'Not reviewed'])],
  ['Correction and authority', ''],
], { header: false, minHeight: ANSWER_HEIGHT / 2, labelColumn: true });

function renderReference(text) {
  return splitSections(parseMarkdown(text)).slice(1).filter(({ title }) => !OMITTED.has(title)).flatMap(({ title, level, blocks }) => [
    heading(title, level),
    ...blocks.map(render),
    ...(blocks.length > 0 ? [responseBox()] : []),
  ]);
}

const renderQuestions = (questions, prefix) => table([0.6, 4, 5], [['No.', 'Question', 'Answer and authority'], ...questions.map((question, index) => [`${prefix}${index + 1}`, question, ''])], { minHeight: ANSWER_HEIGHT });

export function buildReview() {
  const texts = Object.fromEntries(Object.entries(SOURCES).map(([key, file]) => [key, read(file)]));
  const { version } = JSON.parse(read('../package.json'));
  const fingerprint = createHash('sha256').update(Object.values(texts).join('\n')).digest('hex').slice(0, 12);
  const checked = texts.status.match(/^Law checked on: (.+)$/m)[1];
  const disclaimer = read('../skills/pdpa-audit-lk/SKILL.md').match(/^> (This is an automated.+)$/m)[1];

  const body = [
    heading('Legal review of the PDPA duty list', 0),
    paragraph("Sri Lanka's Personal Data Protection Act, No. 9 of 2022, as amended by Act No. 22 of 2025"),
    table([1, 3], [
      ['Reviewed text', `pdpa-audit-lk ${version}, fingerprint ${fingerprint}`],
      ['Law checked on', checked],
      ['Reviewer', ''],
      ['Date', ''],
    ], { header: false, labelColumn: true }),
    heading('What this is for', 2),
    paragraph('pdpa-audit-lk is a free tool that helps software developers find where a product may fall short of the Act. It reads the product\u2019s code, asks its owner questions, and reports each duty as Met, Partly met, Gap, Can\u2019t verify or Not applicable, with evidence. It does not certify compliance and is not legal advice.'),
    paragraph('The duties were written from the English texts by a developer using an AI tool, and no lawyer has checked them. Please tell us where they are wrong, incomplete or misleading.'),
    heading('How to complete it', 2),
    ...[
      'Part 1 lists the open questions. If time is short, please answer this part first.',
      'Parts 2 to 4 give the text the tool uses. Tick one box in each section, and write a correction if it needs one. Please cite the section you rely on.',
      '"Requires" is meant to state the law. "Check" and "Ask" are practical suggestions for finding evidence, and are not meant as law.',
      'Only the English texts were read, and Gazettes 2341/59 and 2366/08 were not read in the original. Please say if the Sinhala text differs.',
      'Part 5 covers the wording shown to users, and sign-off.',
    ].map((text) => paragraph(text, { level: 0 })),
    pageBreak(),
    heading('Part 1: Open questions', 1),
    heading('The Act', 2),
    renderQuestions(readQuestions(texts.duties, 'Questions for a lawyer'), 'A'),
    heading('Overseas transfers', 2),
    renderQuestions(readQuestions(texts.transfers, 'Questions for a lawyer'), 'T'),
    heading('The tool', 2),
    renderQuestions(readQuestions(texts.tool, 'Questions about the tool'), 'U'),
    pageBreak(),
    heading('Part 2: Which provisions are in force', 1),
    ...renderReference(texts.status),
    pageBreak(),
    heading('Part 3: Duties', 1),
    ...renderReference(texts.duties),
    pageBreak(),
    heading('Part 4: Overseas transfers', 1),
    ...renderReference(texts.transfers),
    pageBreak(),
    heading('Part 5: Wording and sign-off', 1),
    heading('Disclaimer in every report', 2),
    paragraph(disclaimer),
    responseBox(),
    heading('Note on duties not in force', 2),
    paragraph('A duty that was not in force on the audit date was tested for readiness. An unmet duty of that kind is not a breach.'),
    responseBox(),
    heading('Sign-off', 2),
    table([1.4, 3], [
      ['Name and qualification', ''],
      ['Parts reviewed', choices(['1', '2', '3', '4', '5'])],
      ['Texts used', choices(['English', 'Sinhala', 'Tamil'])],
      ['Overall view', choices(['Fit to use', 'Fit after the changes given', 'Not fit to use'])],
      ['May the project say a lawyer reviewed the list?', choices(['Yes, with my name', 'Yes, without my name', 'No'])],
      ['Limits or conditions', ''],
      ['Signature and date', ''],
    ], { header: false, minHeight: 500, labelColumn: true }),
  ];
  return { body, file: createDocx({ body, footer: `pdpa-audit-lk ${version} legal review, ${fingerprint}` }) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUTPUT, buildReview().file);
  process.stdout.write(`Wrote ${OUTPUT}\n`);
}
