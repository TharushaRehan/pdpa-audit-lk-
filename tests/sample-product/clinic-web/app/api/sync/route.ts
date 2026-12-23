import { createClient } from '@supabase/supabase-js';
import { records } from '../../../lib/records';

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

export async function POST(request: Request) {
  if (request.headers.get('x-sync-key') !== process.env.SYNC_KEY) return new Response(null, { status: 401 });
  const { data } = await supabase.from('profiles').select('id, full_name, nic, phone_number, date_of_birth');
  for (const profile of data ?? []) {
    await records.query(
      'insert into patient_records (patient_ref, full_name, nic, phone_number, date_of_birth) values ($1, $2, $3, $4, $5)',
      [profile.id, profile.full_name, profile.nic, profile.phone_number, profile.date_of_birth],
    );
  }
  return Response.json({ copied: data?.length ?? 0 });
}
