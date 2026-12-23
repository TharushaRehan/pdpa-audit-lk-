import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SECRET_KEY')!);

Deno.serve(async (request) => {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '');
  const { data } = await admin.auth.getUser(token);
  if (!data.user) return new Response(null, { status: 401 });
  await admin.auth.admin.deleteUser(data.user.id);
  return new Response(null, { status: 204 });
});
