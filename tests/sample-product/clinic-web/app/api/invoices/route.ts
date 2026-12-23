import { requireStaff } from '../../../lib/auth';

const BILLING_URL = process.env.BILLING_API_URL ?? 'https://billing.suwaclinic.example';

export async function POST(request: Request) {
  await requireStaff(request);
  const { fullName, nic, treatment, amount } = await request.json();
  return fetch(`${BILLING_URL}/v1/invoices`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fullName, nic, treatment, amount }),
  });
}
