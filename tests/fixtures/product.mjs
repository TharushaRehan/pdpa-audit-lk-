import { readFileSync } from 'node:fs';

export const productSchema = JSON.parse(readFileSync(new URL('../../skills/pdpa-audit-lk/assets/product.schema.json', import.meta.url), 'utf8'));

// Matches the product and apps in findings.mjs.
export const createProductDocument = (findings) => ({
  schemaVersion: 1,
  product: { name: findings.product.name, owner: 'Sample Clinic', stage: 'In development', businessModel: null, countries: 'Sri Lanka', supportContact: 'Front desk' },
  overview: 'Patients book appointments with a clinic from their phones, and staff manage the bookings.',
  users: [
    { group: 'Patients', use: 'Book and cancel appointments', apps: [findings.confirmation.apps[0].name], source: 'answer' },
    { group: 'Clinic staff', use: 'Review and confirm bookings', apps: [], source: 'answer' },
  ],
  apps: findings.confirmation.apps.map(({ name, type }) => ({ name, purpose: `Purpose of the ${type}`, type, technology: null })),
  processes: [{ name: 'Booking an appointment', steps: ['The patient chooses a time.', 'The clinic confirms it.'], source: 'code' }],
  data: [{ name: 'Symptoms', people: 'Patients', purpose: 'Prepare for the visit', basis: null, storage: 'Database', sharedWith: 'Clinic staff', retention: null }],
  vendors: [{ name: 'Supabase', service: 'Database and sign-in', data: 'All patient data', country: 'Singapore', agreement: null }],
  responsibilities: [{ area: 'Data requests', role: null }, { area: 'Security', role: 'Lead developer' }],
  openPoints: ['Online payment is planned.'],
});
