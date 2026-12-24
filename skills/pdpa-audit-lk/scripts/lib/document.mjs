import { formatDate, parseDate } from './dates.mjs';
import { COLOURS, PdfWriter } from './pdf.mjs';
import { checkContent, checkSchema, findDuplicates } from './validate.mjs';

const TITLE = 'Product document';
const TO_COMPLETE = 'To be completed';
const SOURCES = { answer: "Owner's answer", code: 'Seen in code', document: 'Existing document' };
const STATUS_NOTE = `Draft for the owner to check and complete. It was prepared from the owner's answers and the product's code. "${TO_COMPLETE}" marks anything not yet answered or decided. It is not legal advice and does not show compliance with any law.`;

// Turns the answers into sections that both the PDF and the Markdown copy are written from.
function createSections(document) {
  const { product } = document;
  const missing = [];
  const fill = (value, label) => {
    if (value !== null) return value;
    missing.push(label);
    return TO_COMPLETE;
  };
  const list = (values) => (values.length > 0 ? values.join(', ') : 'None');
  const table = (columns, rows) => (rows.length > 0 ? { type: 'table', columns, rows } : { type: 'text', value: 'None recorded.' });

  const sections = [
    {
      title: 'About the product',
      blocks: [
        { type: 'text', value: fill(document.overview, 'Overview of the product') },
        table([['Item', 1], ['Detail', 3]], [
          ['Owner', fill(product.owner, 'Product owner')],
          ['Stage', fill(product.stage, 'Stage of the product')],
          ['Business model', fill(product.businessModel, 'Business model')],
          ['Countries served', fill(product.countries, 'Countries served')],
          ['Support contact', fill(product.supportContact, 'Support contact')],
        ]),
      ],
    },
    {
      title: 'Who uses it',
      blocks: [table([['Group', 1.2], ['What they do', 3], ['Apps', 1.6], ['Source', 1.2]], document.users.map((user) => [user.group, user.use, list(user.apps), SOURCES[user.source]]))],
    },
    {
      title: 'Apps and services',
      blocks: [table([['App', 1.3], ['Purpose', 3], ['Type', 1.2], ['Technology', 1.6]], document.apps.map((app) => [
        app.name, fill(app.purpose, `Purpose of ${app.name}`), app.type, fill(app.technology, `Technology of ${app.name}`),
      ]))],
    },
    {
      title: 'How it works',
      blocks: document.processes.length === 0 ? [{ type: 'text', value: 'None recorded.' }] : document.processes.flatMap((process) => [
        { type: 'heading', value: process.name },
        { type: 'steps', values: process.steps },
        { type: 'note', value: `Source: ${SOURCES[process.source]}` },
      ]),
    },
    {
      title: 'Personal data',
      blocks: [table([['Data', 1.4], ['Why it is used', 1.6], ['Lawful basis', 1.2], ['Where it is kept', 1.4], ['Shared with', 1.4], ['Kept for', 1.2]], document.data.map((entry) => [
        `${entry.name}\n(${entry.people})`,
        fill(entry.purpose, `Purpose of ${entry.name}`),
        fill(entry.basis, `Lawful basis for ${entry.name}`),
        fill(entry.storage, `Where ${entry.name} is kept`),
        fill(entry.sharedWith, `Who ${entry.name} is shared with`),
        fill(entry.retention, `How long ${entry.name} is kept`),
      ]))],
    },
    {
      title: 'Vendors',
      blocks: [table([['Vendor', 1.2], ['Service', 1.6], ['Data it handles', 1.8], ['Country', 1.1], ['Agreement', 1.3]], document.vendors.map((vendor) => [
        vendor.name,
        vendor.service,
        fill(vendor.data, `Data handled by ${vendor.name}`),
        fill(vendor.country, `Country where ${vendor.name} handles data`),
        fill(vendor.agreement, `Agreement with ${vendor.name}`),
      ]))],
    },
    {
      title: 'Responsibilities',
      blocks: [table([['Area', 1], ['Role responsible', 1]], document.responsibilities.map(({ area, role }) => [area, fill(role, `Who is responsible for ${area}`)]))],
    },
  ];
  const open = [...document.openPoints, ...missing];
  return [...sections, { title: 'Points to complete', blocks: [open.length > 0 ? { type: 'bullets', values: open } : { type: 'text', value: 'None.' }] }];
}

const describeDetails = ({ product }, { audit }) => [
  ['Product', product.name],
  ['Date', formatDate(audit.date)],
  ['Status', 'Draft for review'],
  ['Handling', 'Confidential. Check it before sharing'],
];

export function validateDocument(document, schema, findings) {
  const errors = checkSchema(schema, document);
  if (errors.length > 0) return { errors, warnings: [] };
  const names = document.apps.map(({ name }) => name);
  const confirmed = findings.confirmation.apps.map(({ name }) => name);
  if (document.product.name !== findings.product.name) errors.push('product.name must match findings.json');
  for (const name of findDuplicates(names)) errors.push(`apps lists "${name}" more than once`);
  for (const name of confirmed) if (!names.includes(name)) errors.push(`apps has no entry for "${name}", which the user confirmed`);
  document.users.forEach((user, index) => {
    for (const app of user.apps) if (!names.includes(app)) errors.push(`users[${index}].apps refers to unknown app "${app}"`);
  });
  const content = checkContent(document);
  return { errors: [...errors, ...content.errors], warnings: content.warnings };
}

export async function renderDocument(document, findings) {
  const date = formatDate(findings.audit.date);
  const pdf = await PdfWriter.create({
    title: `${TITLE}: ${document.product.name}`,
    date: parseDate(findings.audit.date),
    header: `${document.product.name}: ${TITLE}, ${date}`,
    footer: 'Confidential. Draft for the owner to check',
  });
  const mark = (text) => (text === TO_COMPLETE ? { text, colour: COLOURS.noticeEdge, bold: true } : text);
  const writers = {
    text: ({ value }) => pdf.text(value),
    note: ({ value }) => pdf.text(value, { size: 9, colour: COLOURS.muted }),
    heading: ({ value }) => pdf.heading(value, { level: 2 }),
    bullets: ({ values }) => pdf.bullets(values),
    steps: ({ values }) => pdf.steps(values),
    table: ({ columns, rows }) => pdf.table(columns, rows.map(([first, ...rest]) => [{ text: first, bold: true }, ...rest.map(mark)])),
  };
  pdf.cover({ title: TITLE, subtitle: document.product.name, details: describeDetails(document, findings) });
  pdf.notice('This is a draft', STATUS_NOTE);
  pdf.endCover();
  for (const { title, blocks } of createSections(document)) {
    pdf.heading(title);
    for (const block of blocks) writers[block.type](block);
  }
  if (pdf.replacedCharacters) pdf.text('Some characters cannot be shown in this PDF and appear as "?". The Markdown copy has the original text.', { size: 9, colour: COLOURS.muted });
  return pdf.finish();
}

const escapeMarkdown = (value) => value.replace(/[\\`*_[\]<>|#]/g, '\\$&');
const toCell = (value) => escapeMarkdown(value).replace(/\s*\n\s*/g, '<br>');
const toLine = (value) => escapeMarkdown(value).replace(/\s*\n\s*/g, ' ');
const toTable = (columns, rows) => [columns, columns.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');

export function renderMarkdown(document, findings) {
  const writers = {
    text: ({ value }) => escapeMarkdown(value),
    note: ({ value }) => escapeMarkdown(value),
    heading: ({ value }) => `### ${toLine(value)}`,
    bullets: ({ values }) => values.map((value) => `- ${toLine(value)}`).join('\n'),
    steps: ({ values }) => values.map((value, index) => `${index + 1}. ${toLine(value)}`).join('\n'),
    table: ({ columns, rows }) => toTable(columns.map(([heading]) => heading), rows.map((cells) => cells.map(toCell))),
  };
  return [
    `# ${toLine(document.product.name)}: ${TITLE}`,
    toTable(['Document details', ''], describeDetails(document, findings).map((cells) => cells.map(toCell))),
    `> ${STATUS_NOTE}`,
    ...createSections(document).flatMap(({ title, blocks }, index) => [`## ${index + 1}. ${title}`, ...blocks.map((block) => writers[block.type](block))]),
  ].join('\n\n').concat('\n');
}
