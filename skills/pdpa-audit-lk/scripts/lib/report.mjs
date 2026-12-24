import { formatDate, parseDate } from './dates.mjs';
import { DUTIES, ITEMISED_DUTIES, PROVISIONS, STATUS_ORDER, getStatus } from './duties.mjs';
import { COLOURS, PdfWriter } from './pdf.mjs';
import { rgb } from '../vendor/pdf-lib.min.mjs';

const TITLE = 'PDPA gap assessment';
const LAW_CHECK_MAX_AGE_DAYS = 30;
const DAY_MS = 86_400_000;

const RESULTS = {
  gap: { label: 'Gap', colour: rgb(0.7, 0.13, 0.1) },
  partly_met: { label: 'Partly met', colour: rgb(0.6, 0.34, 0) },
  cant_verify: { label: "Can't verify", colour: rgb(0.24, 0.3, 0.55) },
  met: { label: 'Met', colour: rgb(0.08, 0.42, 0.22) },
  not_applicable: { label: 'Not applicable', colour: COLOURS.muted },
};
const ROLES = {
  controller: 'Controller',
  joint_controller: 'Joint controller',
  processor: 'Processor',
  sub_processor: 'Sub-processor',
  unclear: 'Unclear',
  unknown: 'Unknown',
};

const capitalise = (value) => value[0].toUpperCase() + value.slice(1);
const listOr = (values, fallback) => (values.length > 0 ? values.join(', ') : fallback);
const resultCell = (result) => ({ text: RESULTS[result].label, bold: true, colour: RESULTS[result].colour });

function createLabels(findings) {
  const commencement = new Map(findings.legalStatus.map((entry) => [entry.provisions, entry.commencement]));
  const describeProvisions = (provisions) => {
    const date = commencement.get(provisions);
    const status = getStatus(date, findings.audit.date);
    if (status === 'no_date') return 'No date appointed';
    return status === 'in_force' ? 'In force' : `Starts ${formatDate(date)}`;
  };
  const definitions = new Map(DUTIES.map((duty) => [duty.id, duty]));
  const apps = new Map(findings.confirmation.apps.map((app) => [app.id, app.name]));
  return {
    describeProvisions,
    describeDuty: (duty) => describeProvisions(definitions.get(duty.id).provisions),
    title: (id) => `${id} ${definitions.get(id).title}`,
    app: (id) => apps.get(id),
  };
}

function describeEvidence(entry) {
  const sources = {
    code: () => `${entry.file}:${entry.line}`,
    document: () => entry.document,
    answer: () => `Question ${entry.questionId}, answered ${formatDate(entry.date)}: "${entry.answer}"`,
    search: () => `Searched: ${entry.searched}`,
  };
  return `${sources[entry.type]()}\n${entry.description}`;
}

function writeCover(pdf, findings) {
  const { audit, confirmation, product } = findings;
  pdf.cover({
    title: TITLE,
    subtitle: product.name,
    details: [
      ['Product owner', product.owner ?? 'Not stated'],
      ['Audit date', formatDate(audit.date)],
      ['Law', "Sri Lanka's Personal Data Protection Act, No. 9 of 2022, as amended by Act No. 22 of 2025"],
      ['Law checked on', formatDate(audit.lawCheckedOn)],
      ['Coverage', `${confirmation.apps.length} ${confirmation.apps.length === 1 ? 'app' : 'apps'}. ${confirmation.partial ? 'Partial audit' : 'All apps the user confirmed'}`],
      ['Handling', 'Confidential. This report describes security weaknesses'],
      ['Prepared with', `pdpa-audit-lk ${findings.skillVersion}`],
    ],
  });

  if (confirmation.partial) {
    const names = confirmation.missingApps.map((app) => app.name).join(', ');
    pdf.notice('This is a partial audit', `These parts of the product were not available: ${names}. Duties that depend on them could not be verified.`);
  }
  const age = Math.round((parseDate(audit.date) - parseDate(audit.lawCheckedOn)) / DAY_MS);
  if (age > LAW_CHECK_MAX_AGE_DAYS) {
    pdf.notice('The legal references may be out of date', `The law was last checked on ${formatDate(audit.lawCheckedOn)}, ${age} days before this audit.`);
  } else if (!audit.liveCheckCompleted) {
    pdf.notice('The live law check was not completed', `This report relies on the law as checked on ${formatDate(audit.lawCheckedOn)}.`);
  }
  if (findings.scope.applies !== 'yes') {
    pdf.notice(findings.scope.applies === 'no' ? 'The Act does not appear to apply' : 'It is unclear whether the Act applies', findings.scope.grounds);
  }
  pdf.text('This is a gap assessment. It is not legal advice and does not certify compliance.', { size: 9, colour: COLOURS.muted });
  pdf.endCover();
}

function writeSummary(pdf, findings, labels) {
  const { duties } = findings;
  pdf.heading('Summary');
  pdf.text(findings.summary);
  pdf.heading('Results by legal status', { level: 2 });
  const statuses = STATUS_ORDER.map((status) => duties.filter((duty) => duty.legalStatus === status)).filter((group) => group.length > 0);
  const groups = new Map();
  for (const duty of statuses.flat()) {
    const label = labels.describeDuty(duty);
    groups.set(label, [...(groups.get(label) ?? []), duty]);
  }
  pdf.table(
    [['Legal status', 3], ...Object.values(RESULTS).map(({ label }) => [label, 1.5]), ['Total', 1]],
    [...groups].map(([label, group]) => [
      { text: label, bold: true },
      ...Object.keys(RESULTS).map((result) => String(group.filter((duty) => duty.result === result).length)),
      String(group.length),
    ]),
  );
  pdf.text('A duty that was not in force on the audit date was tested for readiness. An unmet duty of that kind is not a breach.', { size: 9, colour: COLOURS.muted });
  pdf.heading('Every duty at a glance', { level: 2 });
  pdf.table(
    [['Duty', 4], ['Legal status', 2.4], ['Result', 1.6]],
    DUTIES.map(({ id }) => duties.find((duty) => duty.id === id)).map((duty) => [labels.title(duty.id), labels.describeDuty(duty), resultCell(duty.result)]),
  );
}

function writeApps(pdf, { confirmation, scope }) {
  pdf.heading('Apps covered');
  pdf.text(`The user confirmed this list on ${formatDate(confirmation.confirmedAt)} with these words: ${confirmation.answer}`);
  pdf.table(
    [['App', 2], ['Path', 2.2], ['Type', 1.5], ['Stack', 2], ['Personal data', 1.3]],
    confirmation.apps.map((app) => [{ text: app.name, bold: true }, app.path, app.type, listOr(app.stack, 'Not known'), capitalise(app.personalData)]),
  );
  if (confirmation.missingApps.length > 0) {
    pdf.heading('Not available for this audit', { level: 2 });
    pdf.table([['App', 1], ['Purpose', 2]], confirmation.missingApps.map((app) => [{ text: app.name, bold: true }, app.purpose]));
  }
  pdf.heading('Excluded', { level: 2 });
  if (confirmation.exclusions.length > 0) pdf.table([['Item', 1], ['Reason', 2]], confirmation.exclusions.map((item) => [{ text: item.name, bold: true }, item.reason]));
  else pdf.text('Nothing was excluded.');
  if (confirmation.changesSinceLastRun.length > 0) {
    pdf.heading('Changes since the last audit', { level: 2 });
    pdf.bullets(confirmation.changesSinceLastRun);
  }
  pdf.heading('Scope and role', { level: 2 });
  pdf.text(`Does the Act apply? ${capitalise(scope.applies)}. ${scope.grounds}`);
  pdf.table([['Processing activity', 2], ['Role of the owner', 1.3], ['Reason', 3]], scope.activities.map((activity) => [{ text: activity.name, bold: true }, ROLES[activity.role], activity.reason]));
}

function writeLegalStatus(pdf, { audit, instruments, legalStatus }, labels) {
  pdf.heading('Legal status on the audit date');
  pdf.text(`Law checked on ${formatDate(audit.lawCheckedOn)}. ${audit.liveCheckCompleted ? 'The live check was completed.' : 'The live check was not completed.'}`);
  if (audit.pagesNotChecked.length > 0) {
    pdf.text('Pages that could not be checked:', { after: 2 });
    pdf.bullets(audit.pagesNotChecked);
  }
  const sources = new Map(legalStatus.map((entry) => [entry.provisions, entry.source]));
  pdf.table([['Provisions', 3], ['Status', 1.6], ['Source', 2.4]], Object.entries(PROVISIONS).map(([key, label]) => [label, { text: labels.describeProvisions(key), bold: true }, sources.get(key)]));
  if (instruments.length > 0) {
    pdf.heading('Directives, rules and drafts', { level: 2 });
    pdf.table([['Title', 3], ['Status', 1.6], ['Note', 2.4]], instruments.map((item) => [
      item.title,
      { text: `${item.status === 'issued' ? 'Issued' : 'Draft only'}${item.date ? `, ${formatDate(item.date)}` : ''}`, bold: true },
      item.note ?? '',
    ]));
  }
  if (audit.lawChanges.length > 0) {
    pdf.heading('Changes found by the live check', { level: 2 });
    pdf.table([['Change', 2], ['Date', 1], ['Effect', 3]], audit.lawChanges.map((change) => [{ text: change.title, bold: true }, change.date ? formatDate(change.date) : 'Not stated', change.effect]));
  }
}

function writeData(pdf, { dataMap, transfers }, labels) {
  pdf.heading('Data map and overseas transfers');
  if (dataMap.length === 0) pdf.text('No personal data was found.');
  for (const entry of dataMap) {
    const flags = [entry.specialCategory && 'special category', entry.relatesToChild && 'may relate to a child'].filter(Boolean);
    pdf.heading(`${entry.field}${flags.length > 0 ? ` (${flags.join(', ')})` : ''}`, { level: 3, keepWith: 90 });
    pdf.table([['Item', 1], ['Detail', 4]], [
      ['Apps', listOr(entry.apps.map(labels.app), 'None')],
      ['Collection', entry.collection],
      ['Purpose', entry.purpose],
      ['Lawful basis', entry.basis],
      ['Storage', listOr(entry.storage, 'None found')],
      ['Recipients', listOr(entry.recipients, 'None found')],
      ['Retention', entry.retention],
      ['Deletion', entry.deletion],
    ].map(([label, value]) => [{ text: label, bold: true }, value]));
  }
  pdf.heading('Overseas transfers', { level: 2 });
  if (transfers.length === 0) {
    pdf.text('No transfer of personal data out of Sri Lanka was found.');
    return;
  }
  pdf.table([['Recipient', 1.5], ['Country', 1.1], ['Data and purpose', 2.2], ['Instrument or exception', 1.6], ['Evidence', 2.6]], transfers.map((transfer) => [
    { text: `${transfer.recipient}\n${ROLES[transfer.role]}`, bold: true },
    capitalise(transfer.country),
    `${listOr(transfer.data, 'Not known')}\n${transfer.purpose}`,
    transfer.mechanism,
    transfer.evidence.map(describeEvidence).join('\n'),
  ]));
}

function writeDuties(pdf, { duties }, labels) {
  pdf.heading('Every duty');
  for (const { id } of DUTIES) {
    const duty = duties.find((candidate) => candidate.id === id);
    const { label, colour } = RESULTS[duty.result];
    pdf.heading(labels.title(id), { level: 2, numbered: false, keepWith: 100 });
    pdf.badge(label, colour, `${duty.law.join(', ')}. ${labels.describeDuty(duty)}`);
    pdf.text(duty.explanation);
    if (duty.items?.length > 0) {
      pdf.table([['Item', 3], ['Result', 1.2], ['Note', 3]], duty.items.map((item) => [`(${item.item}) ${ITEMISED_DUTIES[id]?.[item.item] ?? ''}`, resultCell(item.result), item.note ?? '']));
    }
    if (duty.byApp.length > 0) {
      pdf.table([['App', 1.7], ['Result', 1.2], ['Note', 4]], duty.byApp.map((entry) => [labels.app(entry.app), resultCell(entry.result), entry.note ?? '']));
    }
    pdf.text('Evidence', { size: 9.5, bold: true, after: 2 });
    pdf.bullets(duty.evidence.map(describeEvidence), { size: 9 });
  }
}

function describeFixDuties(duties, labels) {
  const groups = Map.groupBy(duties, labels.describeDuty);
  return [...groups].map(([status, group]) => `${group.map(({ id }) => id).join(', ')}\n${status}`).join('\n');
}

function writeFixes(pdf, { duties, fixes }, labels) {
  pdf.heading('Fix list');
  if (fixes.length === 0) {
    pdf.text('No fixes were identified.');
    return;
  }
  pdf.text('Ranked by legal status, then by harm to people, then by effort.');
  const byId = new Map(duties.map((duty) => [duty.id, duty]));
  pdf.table([['#', 0.4], ['Change', 3.4], ['Why', 2.6], ['Duty', 1.7], ['Effort', 0.8]], fixes.map((fix) => [
    { text: String(fix.rank), bold: true },
    [fix.change, [fix.app && labels.app(fix.app), fix.file].filter(Boolean).join(': ')].filter(Boolean).join('\n'),
    fix.reason,
    describeFixDuties(fix.dutyIds.map((id) => byId.get(id)), labels),
    capitalise(fix.effort),
  ]));
}

function writeQuestions(pdf, { lawyerQuestions, disclaimer }) {
  pdf.heading('Questions for a lawyer');
  if (lawyerQuestions.length === 0) pdf.text('No questions were recorded.');
  else pdf.bullets(lawyerQuestions.map(({ question, dutyIds }) => (dutyIds.length > 0 ? `${question} (${dutyIds.join(', ')})` : question)));
  pdf.heading('Disclaimer', { numbered: false, keepWith: 90 });
  pdf.text(disclaimer);
  if (pdf.replacedCharacters) {
    pdf.text('Some characters cannot be shown in this PDF and appear as "?". The original text is in findings.json.', { size: 9, colour: COLOURS.muted });
  }
}

export async function renderReport(findings) {
  const pdf = await PdfWriter.create({
    title: `${TITLE}: ${findings.product.name}`,
    date: parseDate(findings.audit.date),
    header: `${findings.product.name}: ${TITLE}, ${formatDate(findings.audit.date)}`,
    footer: 'Confidential. Gap assessment, not legal advice',
  });
  const labels = createLabels(findings);
  writeCover(pdf, findings);
  writeSummary(pdf, findings, labels);
  writeApps(pdf, findings);
  writeLegalStatus(pdf, findings, labels);
  writeData(pdf, findings, labels);
  writeDuties(pdf, findings, labels);
  writeFixes(pdf, findings, labels);
  writeQuestions(pdf, findings);
  return pdf.finish();
}
