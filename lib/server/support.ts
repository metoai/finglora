import { callSupabaseServerRpc, getAdminRpcSecret, getSupabaseRpcCredentials } from '@/lib/server/admin-auth';

export function callSupportRpc(
  name: 'support_submit_message' | 'admin_list_support_messages',
  args: Record<string, string | null>
) {
  const secret = getAdminRpcSecret();
  if (!secret || !getSupabaseRpcCredentials()) {
    throw new Error('Support database is not configured');
  }

  return callSupabaseServerRpc(name, { ...args, p_admin_secret: secret });
}
