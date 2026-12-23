import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SECRET_KEY')!);

Deno.serve(async (request) => {
  const caller = await admin.auth.getUser(request.headers.get('Authorization')?.replace('Bearer ', ''));
  if (caller.data.user?.app_metadata.role !== 'staff') return new Response(null, { status: 403 });

  const { allergy, title, body } = await request.json();
  const { data: patients } = await admin.from('profiles').select('id').ilike('allergies', `%${allergy}%`);
  const { data: tokens } = await admin.from('push_tokens').select('push_token').in('user_id', (patients ?? []).map(({ id }) => id));
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify((tokens ?? []).map(({ push_token }) => ({ to: push_token, title, body }))),
  });
  return Response.json({ sent: tokens?.length ?? 0 });
});
