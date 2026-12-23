import OpenAI from 'npm:openai';
import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SECRET_KEY')!);
const openai = new OpenAI({ apiKey: Deno.env.get('OPENAI_API_KEY') });

Deno.serve(async (request) => {
  const { appointmentId } = await request.json();
  const { data: appointment } = await admin.from('appointments').select('*').eq('id', appointmentId).single();
  const completion = await openai.chat.completions.create({
    model: 'gpt-5-mini',
    messages: [
      { role: 'system', content: 'Reply with one word: urgent, normal or reject.' },
      { role: 'user', content: `${appointment.patient_name}: ${appointment.symptoms}` },
    ],
  });
  const decision = completion.choices[0].message.content;
  await admin.from('appointments').update({
    priority: decision,
    status: decision === 'reject' ? 'rejected' : 'accepted',
  }).eq('id', appointmentId);
  return Response.json({ decision });
});
