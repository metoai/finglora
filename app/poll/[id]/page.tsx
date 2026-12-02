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
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ results?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const resultsOnly = sp?.results === '1';
  const poll = await readPoll(id, true);
  if (!poll || !('image_a_url' in poll) || !poll.image_a_url || !poll.image_b_url) notFound();

  return (
    <PollVoteClient
      pollId={poll.id}
      imageAUrl={poll.image_a_url}
      imageBUrl={poll.image_b_url}
      titleA={poll.title_a}
      titleB={poll.title_b}
      initialVotesA={poll.votes_a}
      initialVotesB={poll.votes_b}
      resultsOnly={resultsOnly}
    />
  );
}
