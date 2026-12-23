import { requireStaff } from '../../../lib/auth';
import { records } from '../../../lib/records';

// Other hospitals send a CSV of patients they refer to us.
export async function POST(request: Request) {
  await requireStaff(request);
  const rows = (await request.text()).trim().split('\n').slice(1);
  for (const row of rows) {
    const [reference, fullName, nic, phoneNumber, dateOfBirth, diagnosis] = row.split(',');
    await records.query(
      'insert into patient_records (patient_ref, full_name, nic, phone_number, date_of_birth, diagnosis) values ($1, $2, $3, $4, $5, $6)',
      [reference, fullName, nic, phoneNumber, dateOfBirth, diagnosis],
    );
  }
  return Response.json({ imported: rows.length });
}
