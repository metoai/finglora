import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { readPoll } from '@/lib/server/read-poll';
import PollVoteClient from '@/components/surfaces/PollVoteClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Which set should I get? — Finglora Nail Poll',
    description: 'Help me choose between Option A and Option B! Vote with 1 tap on Finglora.',
  };
}

export default async function PollPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const poll = await readPoll(id, true);
  if (!poll || !('image_a_url' in poll) || !poll.image_a_url || !poll.image_b_url) notFound();

  return (
    <PollVoteClient
      pollId={poll.id}
      imageAUrl={poll.image_a_url}
      imageBUrl={poll.image_b_url}
      titleA={poll.title_a}
      titleB={poll.title_b}
    />
  );
}
