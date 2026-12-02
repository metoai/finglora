import { callSupabaseServerRpc, getSupabaseRpcCredentials } from '@/lib/server/admin-auth';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export const POLL_ID_PATTERN = /^[a-zA-Z0-9]{8}$/;

export interface PollCounts {
  id: string;
  votes_a: number;
  votes_b: number;
}

export interface PollDetails extends PollCounts {
  image_a_url: string;
  image_b_url: string;
  title_a: string;
  title_b: string;
}

export async function readPoll(id: string, includeImages: true): Promise<PollDetails | null>;
export async function readPoll(id: string, includeImages: false): Promise<PollCounts | null>;
export async function readPoll(id: string, includeImages: boolean): Promise<PollDetails | PollCounts | null> {
  if (!POLL_ID_PATTERN.test(id)) return null;

  if (getSupabaseRpcCredentials()) {
    const rpcRes = await callSupabaseServerRpc('get_nail_poll', {
      p_poll_id: id,
      p_include_images: includeImages,
    });
    if (rpcRes.ok) {
      const rows = await rpcRes.json();
      const row = Array.isArray(rows) ? (rows[0] ?? null) : rows;
      return row as PollDetails | PollCounts | null;
    }
    const errText = await rpcRes.text().catch(() => '');
    if (!errText.includes('PGRST202')) {
      throw new Error('Could not load this poll.');
    }
  }

  // Older projects can continue serving shared links until the poll migration is applied.
  const supabase = await getSupabaseServerClient();
  const legacy = includeImages
    ? await supabase.from('nail_polls').select('id, image_a_url, image_b_url, title_a, title_b, votes_a, votes_b').eq('id', id).maybeSingle()
    : await supabase.from('nail_polls').select('id, votes_a, votes_b').eq('id', id).maybeSingle();
  if (legacy.error) throw new Error('Could not load this poll.');
  return legacy.data as PollDetails | PollCounts | null;
}
