import { createClient } from '@supabase/supabase-js';

const client = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!,
);

export async function listReports(patientId: string) {
  const { data } = await client.storage.from('lab-reports').list(patientId);
  return (data ?? []).map((file) => client.storage.from('lab-reports').getPublicUrl(`${patientId}/${file.name}`).data.publicUrl);
}
