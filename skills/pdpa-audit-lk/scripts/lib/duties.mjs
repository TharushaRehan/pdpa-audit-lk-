export const VERSION = '0.1.0';

// [ID, title, provisions]. IDs and titles match references/duties.md.
export const DUTIES = [
  ['D5.1', 'Lawful basis', 'part_1'],
  ['D5.2', 'Special categories', 'part_1'],
  ['D5.3', 'Consent conditions', 'part_1'],
  ['D5.4', 'Criminal investigation data', 'part_1'],
  ['D6', 'Purpose', 'part_1'],
  ['D7', 'Minimisation', 'part_1'],
  ['D8', 'Accuracy', 'part_1'],
  ['D9', 'Retention', 'part_1'],
  ['D10', 'Security', 'part_1'],
  ['D11.1', 'Privacy notice', 'part_1'],
  ['D11.2', 'Notice for data obtained indirectly', 'part_1'],
  ['D11.3', 'Telling people about decisions on requests', 'part_1'],
  ['D12', 'Data Protection Management Programme', 'part_1'],
  ['D13', 'Access', 'part_2'],
  ['D14.1', 'Withdrawal of consent', 'part_2'],
  ['D14.2', 'Objection', 'part_2'],
  ['D15', 'Rectification and completion', 'part_2'],
  ['D16', 'Erasure', 'part_2'],
  ['D17', 'Handling requests', 'part_2'],
  ['D18', 'Automated decisions', 'part_2'],
  ['D19', 'Appeals', 'part_2'],
  ['D20', 'Data Protection Officer', 'part_3'],
  ['D21.1', 'Choosing and contracting processors', 'part_3'],
  ['D21.2', 'Joint controllers', 'part_3'],
  ['D22', 'Processor duties', 'part_3'],
  ['D23', 'Breach notification', 'part_3'],
  ['D24', 'Impact assessment', 'part_3'],
  ['D25', 'Mitigating risk', 'part_3'],
  ['D26', 'Overseas transfers', 'part_3'],
  ['D27', 'Marketing messages', 'part_4'],
].map(([id, title, provisions]) => ({ id, title, provisions }));

export const PROVISIONS = {
  sections_2_3: 'Sections 2 and 3: application, precedence over other law',
  part_1: 'Part I (4-12): processing obligations',
  part_2: 'Part II (13-19): rights of data subjects',
  part_3: 'Part III (20-26): controllers and processors',
  part_4: 'Part IV (27): solicited messages',
  part_5: 'Part V (28-35): the Authority, including directives',
  part_7: 'Part VII (38-40): penalties and exemptions',
};

// Short labels for the lettered items that need a result each.
export const ITEMISED_DUTIES = {
  'D11.1': {
    a: 'Controller identity and contact details',
    b: 'Data Protection Officer contact details',
    c: 'Purposes and legal basis',
    d: 'Legitimate interest relied on',
    e: 'Categories of personal data',
    f: 'Right to withdraw consent, and how',
    g: 'Recipients or third parties',
    h: 'Cross-border transfers',
    i: 'Retention period or criteria',
    j: 'Rights in Part II, and how to use them',
    k: 'Right to complain to the Authority',
    l: 'Whether providing the data is required',
    m: 'Automated decisions and profiling',
  },
  D12: {
    a: 'Catalogued records',
    b: 'Design suited to the processing',
    c: 'Safeguards from impact assessments',
    d: 'Integration into governance',
    e: 'Internal oversight',
    f: 'Complaints, inquiries and breach identification',
    g: 'Periodic monitoring and updates',
    h: 'Support for data subject rights',
  },
};

export const STATUS_ORDER = ['in_force', 'starts_later', 'no_date'];

export function getStatus(commencement, auditDate) {
  if (!commencement) return 'no_date';
  return commencement <= auditDate ? 'in_force' : 'starts_later';
}
