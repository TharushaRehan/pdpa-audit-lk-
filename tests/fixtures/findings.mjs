import { readFileSync } from 'node:fs';
import { DUTIES, getStatus, VERSION } from '../../skills/pdpa-audit-lk/scripts/lib/duties.mjs';

export const schema = JSON.parse(readFileSync(new URL('../../skills/pdpa-audit-lk/assets/findings.schema.json', import.meta.url), 'utf8'));

export const sourceFiles = {
  'mobile/src/signup.tsx': 'line\n'.repeat(80),
  'api/src/account.ts': 'line\n'.repeat(120),
  'api/supabase/migrations/001.sql': 'line\n'.repeat(60),
};

const BACKGROUND = 'Authority background page, as at 16 November 2026';
const COMMENCEMENT = {
  sections_2_3: ['2027-01-01', 'Gazette 2498/16 of 22 July 2026'],
  part_1: ['2027-01-01', 'Gazette 2498/16 of 22 July 2026'],
  part_2: [null, BACKGROUND],
  part_3: ['2027-01-01', 'Gazette 2498/16 of 22 July 2026'],
  part_4: [null, BACKGROUND],
  part_5: ['2023-07-17', 'Gazette 2341/59, as reported by the Authority'],
  part_7: [null, BACKGROUND],
};

const search = { type: 'search', description: 'Nothing relevant was found.', searched: 'All source folders and documents provided, for related terms.' };
const code = (file, line, description) => ({ type: 'code', file, line, description });
const answer = (questionId, text, description) => ({ type: 'answer', questionId, question: 'As in the questionnaire.', answer: text, date: '2026-12-23', description });

const DETAILS = {
  'D5.2': {
    result: 'gap',
    explanation: 'Symptoms and blood group are health data. No Schedule II condition is recorded, and the sign-up form does not ask age or seek a guardian\'s consent for people under 16.',
    byApp: [{ app: 'mobile', result: 'gap', note: 'No age question or guardian consent.' }, { app: 'api', result: 'cant_verify' }],
    evidence: [code('mobile/src/signup.tsx', 42, 'The form collects symptoms and blood group with no consent step.'), answer('A6', 'Yes, parents book for their children.', 'Data about children is held.')],
  },
  D10: {
    result: 'partly_met',
    explanation: 'Traffic is encrypted and most tables limit access by user. The appointments table has no row-level rule, so any signed-in user can read every appointment.',
    byApp: [{ app: 'mobile', result: 'met', note: 'Tokens are kept in the device keychain.' }, { app: 'api', result: 'gap', note: 'The appointments table has no access rule.' }],
    evidence: [code('api/supabase/migrations/001.sql', 31, 'The appointments table is created without row-level security.')],
  },
  'D11.1': {
    result: 'partly_met',
    explanation: 'A notice is shown at sign-up but leaves out several items, including overseas transfers.',
    items: [...'abcdefghijklm'].map((item) => ({ item, result: 'ghk'.includes(item) ? 'gap' : 'd' === item ? 'not_applicable' : 'met', ...('h' === item && { note: 'Crash reports go to the United States but the notice does not say so.' }) })),
    byApp: [{ app: 'mobile', result: 'partly_met' }],
    evidence: [{ type: 'document', document: 'Privacy notice, version 3, sections 1 to 6', description: 'Lists purposes, contact details and retention.' }],
  },
  D12: {
    result: 'gap',
    explanation: 'There is no written programme.',
    items: [...'abcdefgh'].map((item) => ({ item, result: 'gap' })),
    byApp: [],
    evidence: [answer('B8', 'No, not yet.', 'No programme exists.')],
  },
  D16: {
    result: 'gap',
    explanation: 'Deleting an account removes the profile but leaves uploaded files and crash reports in place.',
    byApp: [{ app: 'mobile', result: 'met' }, { app: 'api', result: 'gap', note: 'Files are left in storage.' }],
    evidence: [code('api/src/account.ts', 88, 'Deletes the profile row only.')],
  },
};

export function createFindings({ date = '2026-12-23' } = {}) {
  const duties = DUTIES.map(({ id, provisions }) => ({
    id,
    result: 'cant_verify',
    legalStatus: getStatus(COMMENCEMENT[provisions][0], date),
    law: [`s.${id.slice(1).split('.')[0]}`],
    explanation: 'The documents needed to test this duty were not provided.',
    byApp: [],
    evidence: [{ ...search }],
    ...structuredClone(DETAILS[id]),
  }));
  return {
    schemaVersion: 1,
    skillVersion: VERSION,
    product: { name: 'Sample Clinic', owner: 'Sample Clinic (Pvt) Ltd' },
    audit: { date, lawCheckedOn: '2026-12-23', liveCheckCompleted: true, pagesNotChecked: [], lawChanges: [] },
    confirmation: {
      answer: 'Yes, that is everything except the old admin site',
      confirmedAt: '2026-12-23T10:15:00+05:30',
      apps: [
        { id: 'mobile', name: 'Patient app', path: 'mobile', type: 'mobile app', stack: ['Expo', 'React Native'], personalData: 'yes' },
        { id: 'api', name: 'Clinic API', path: 'api', type: 'API', stack: ['Express', 'Supabase'], personalData: 'yes' },
      ],
      exclusions: [{ name: 'brand-assets', reason: 'Holds images only.' }],
      missingApps: [{ name: 'admin', purpose: 'Staff website for managing appointments.' }],
      partial: true,
      partialAccepted: true,
      changesSinceLastRun: [],
    },
    legalStatus: Object.entries(COMMENCEMENT).map(([provisions, [commencement, source]]) => ({ provisions, commencement, source })),
    instruments: [
      { title: 'Personal Data Protection (Instruments for Cross-Border Data Flows) Directives No. 1 of 2026', status: 'issued', date: '2026-12-18', note: 'Contains no commencement clause.' },
      { title: 'Personal data breach notification rules', status: 'draft_only', date: '2024-10-01' },
    ],
    scope: {
      applies: 'yes',
      grounds: 'The owner is incorporated in Sri Lanka and offers the service to people there (s.2(1)(b)).',
      activities: [{ name: 'Booking appointments', role: 'controller', reason: 'The owner decides what is collected and why.' }],
    },
    summary: 'Health data is collected without a recorded condition or guardian consent, and any signed-in user can read every appointment. Account deletion leaves files behind. The staff website was not available, so duties that depend on it could not be verified.',
    dataMap: [
      { field: 'Symptoms', specialCategory: true, relatesToChild: true, apps: ['mobile', 'api'], collection: 'Booking form, directly from the person', purpose: 'Preparing for the appointment', basis: 'not stated', storage: ['Supabase database', 'Device cache'], recipients: ['Supabase', 'Sentry'], retention: 'none found', deletion: 'Row deleted. Crash reports are not.' },
      { field: 'Phone number', specialCategory: false, relatesToChild: false, apps: ['mobile', 'api'], collection: 'Sign-up form', purpose: 'Reminders', basis: 'Contract', storage: ['Supabase database'], recipients: ['Supabase'], retention: 'Two years', deletion: 'Row deleted.' },
    ],
    transfers: [
      { recipient: 'Sentry', role: 'processor', country: 'United States', data: ['Crash reports', 'Device identifiers'], purpose: 'Finding faults', mechanism: 'none found', evidence: [code('mobile/src/signup.tsx', 3, 'Crash reporting starts with the app.'), answer('B19', 'We did not know data left the country.', 'No instrument exists.')] },
      { recipient: 'Supabase', role: 'processor', country: 'unknown', data: ['All account data'], purpose: 'Hosting', mechanism: 'none found', evidence: [search] },
    ],
    duties,
    fixes: [
      { rank: 1, dutyIds: ['D10'], app: 'api', file: 'api/supabase/migrations/001.sql', change: 'Add row-level security to the appointments table.', reason: 'Any signed-in user can read health data about others, including children.', effort: 'small' },
      { rank: 2, dutyIds: ['D5.2'], app: 'mobile', file: 'mobile/src/signup.tsx', change: 'Ask age and add consent, with guardian consent for people under 16.', reason: 'Health data and data about children need a Schedule II condition.', effort: 'medium' },
      { rank: 3, dutyIds: ['D11.1'], app: 'mobile', change: 'Add recipients, overseas transfers and the right to complain to the notice.', reason: 'Three required items are missing.', effort: 'small' },
      { rank: 4, dutyIds: ['D12'], change: 'Write a management programme and name an owner.', reason: 'None exists.', effort: 'large' },
      { rank: 5, dutyIds: ['D16'], app: 'api', file: 'api/src/account.ts', change: 'Delete stored files and crash reports with the account.', reason: 'Data outlives the account.', effort: 'medium' },
    ],
    lawyerQuestions: [
      { question: 'Do special categories need a Schedule II condition alone, or a Schedule I condition as well?', dutyIds: ['D5.1', 'D5.2'] },
      { question: 'Must consent withdrawal be honoured before Part II is in force?', dutyIds: ['D14.1'] },
    ],
    disclaimer: schema.properties.disclaimer.const,
  };
}
