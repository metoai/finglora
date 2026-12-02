import { getAdminRpcSecret } from '@/lib/server/admin-auth';

export function callSupportRpc(
  name: 'support_submit_message' | 'admin_list_support_messages',
  args: Record<string, string | null>
) {
  const secret = getAdminRpcSecret();
  if (!secret) throw new Error('Support database is not configured');

  return fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ...args, p_admin_secret: secret }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
}
