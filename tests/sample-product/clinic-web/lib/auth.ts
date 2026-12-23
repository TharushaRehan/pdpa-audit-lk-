import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);

export async function requireStaff(request: Request) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  const { data } = await supabase.auth.getUser(token);
  if (data.user?.app_metadata.role !== 'staff') throw new Response('Forbidden', { status: 403 });
  return data.user;
}
