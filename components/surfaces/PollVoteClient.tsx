'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BarChart3, Check, Copy, Hand, RefreshCw, Trophy, Users } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';

interface PollVoteClientProps {
  pollId: string;
  imageAUrl: string;
  imageBUrl: string;
  titleA: string;
  titleB: string;
  initialVotesA: number;
  initialVotesB: number;
  resultsOnly?: boolean;
}

export default function PollVoteClient({
  pollId,
  imageAUrl,
  imageBUrl,
  titleA,
  titleB,
  initialVotesA,
  initialVotesB,
  resultsOnly = false,
}: PollVoteClientProps) {
  const [votesA, setVotesA] = useState(initialVotesA);
  const [votesB, setVotesB] = useState(initialVotesB);
  const [myVote, setMyVote] = useState<'A' | 'B' | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (resultsOnly) return;
    const saved = localStorage.getItem(`finglora_poll_vote_${pollId}`);
    if (saved === 'A' || saved === 'B') {
      setMyVote(saved);
    }
  }, [pollId, resultsOnly]);

  const totalVotes = votesA + votesB;
  const pctA = totalVotes > 0 ? Math.round((votesA / totalVotes) * 100) : 0;
  const pctB = totalVotes > 0 ? 100 - pctA : 0;
  const margin = Math.abs(votesA - votesB);
  const leader: 'A' | 'B' | 'tie' =
    votesA === votesB ? 'tie' : votesA > votesB ? 'A' : 'B';

  const handleVote = async (choice: 'A' | 'B') => {
    if (myVote || isVoting || resultsOnly) return;
    setIsVoting(true);
    try {
      const res = await fetch(`/api/polls/${pollId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice }),
      });
      if (res.ok) {
        setMyVote(choice);
        localStorage.setItem(`finglora_poll_vote_${pollId}`, choice);
      }
    } finally {
      setIsVoting(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch(`/api/polls/${pollId}/vote`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setVotesA(data.votesA);
        setVotesB(data.votesB);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCopyVoterLink = async () => {
    const voterUrl = `${window.location.origin}/poll/${pollId}`;
    await navigator.clipboard.writeText(voterUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // ---------------------------------------------------------------------------
  // CREATOR ANALYTICS PAGE (?results=1)
  // ---------------------------------------------------------------------------
  if (resultsOnly) {
    return (
      <div className="min-h-screen bg-[#FCFAF8] text-[#1F1A1C] flex flex-col">
        <header className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-4 flex items-center justify-between border-b border-stone-200/70">
          <Link href="/" className="inline-flex items-center gap-2">
            <BrandLogo size="sm" />
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyVoterLink}
              className="h-9 px-3 rounded-xl bg-white border border-stone-200 hover:border-stone-300 text-xs font-semibold text-[#1F1A1C] inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#E0246A]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Copied' : 'Copy Voter Link'}
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              className="h-9 px-3 rounded-xl bg-[#1F1A1C] hover:bg-stone-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {/* Title */}
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#E0246A] mb-1">
              <BarChart3 className="w-3.5 h-3.5" />
              Poll Analytics
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-[#1F1A1C]">
              Which set should I get?
            </h1>
          </div>

          {/* KPI Summary Row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs">
              <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1">
                <Users className="w-3.5 h-3.5" />
                Total Votes
              </div>
              <p className="text-2xl sm:text-3xl font-semibold text-[#1F1A1C] tabular-nums">
                {totalVotes}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs">
              <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1">
                <Trophy className="w-3.5 h-3.5 text-[#E0246A]" />
                Leading
              </div>
              <p className="text-2xl sm:text-3xl font-semibold text-[#1F1A1C]">
                {totalVotes === 0 ? '—' : leader === 'tie' ? 'Tie' : `Set ${leader}`}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs">
              <div className="text-xs text-stone-500 mb-1">Lead Margin</div>
              <p className="text-2xl sm:text-3xl font-semibold text-[#E0246A] tabular-nums">
                {totalVotes === 0 ? '0' : `+${margin}`}
              </p>
            </div>
          </div>

          {/* Detailed Breakdown Card */}
          <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1F1A1C]">Vote Breakdown</h2>
              <span className="text-xs text-stone-400">Numbers update live on refresh</span>
            </div>

            <div className="space-y-4">
              {[
                { key: 'A' as const, url: imageAUrl, title: titleA, votes: votesA, pct: pctA, accent: false },
                { key: 'B' as const, url: imageBUrl, title: titleB, votes: votesB, pct: pctB, accent: true },
              ].map((opt) => {
                const isWinner = totalVotes > 0 && leader === opt.key;
                return (
                  <div
                    key={opt.key}
                    className={`rounded-2xl border p-3.5 flex items-center gap-4 ${
                      isWinner ? 'border-[#E0246A]/40 bg-[#FDF5F8]/50' : 'border-stone-200/70 bg-stone-50/40'
                    }`}
                  >
                    {/* Thumbnail */}
                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-stone-100 shrink-0 border border-stone-200/60">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={opt.url} alt={opt.title} className="w-full h-full object-cover" />
                    </div>

                    {/* Bar + Numbers */}
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-lg text-xs font-bold text-white flex items-center justify-center shrink-0 ${
                              opt.accent ? 'bg-[#E0246A]' : 'bg-[#1F1A1C]'
                            }`}
                          >
                            {opt.key}
                          </span>
                          <span className="text-sm font-semibold text-[#1F1A1C] truncate">
                            Set {opt.key}
                          </span>
                          {isWinner && (
                            <span className="px-2 py-0.5 rounded-full bg-[#E0246A] text-white text-[10px] font-semibold">
                              Winner
                            </span>
                          )}
                        </div>
                        <span className="text-lg font-bold text-[#1F1A1C] tabular-nums">
                          {opt.votes}
                        </span>
                      </div>

                      <div className="w-full h-3 rounded-full bg-stone-200/70 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            opt.accent ? 'bg-[#E0246A]' : 'bg-[#1F1A1C]'
                          }`}
                          style={{ width: `${opt.pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white rounded-2xl border border-stone-200/80 p-4">
            <p className="text-xs text-stone-500">
              Ready to wear the winning look? Open Virtual Try-On or History.
            </p>
            <Link
              href="/history"
              className="h-10 px-4 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to My History
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VOTER PAGE (/poll/[id]) — Zero vote numbers shown to voters!
  // ---------------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FCFAF8] via-[#FDF5F7] to-[#FCFAF8] text-[#1F1A1C] flex flex-col">
      <header className="w-full max-w-2xl mx-auto px-4 pt-6 pb-2 flex items-center justify-center">
        <Link href="/" className="inline-flex items-center gap-2">
          <BrandLogo size="sm" />
        </Link>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-6 flex flex-col items-center">
        {myVote ? (
          /* Post-Vote Thank You + Conversion Card */
          <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200/80 p-6 sm:p-7 text-center shadow-lg space-y-5 my-auto">
            {/* Chosen Look Thumbnail + Checkmark */}
            <div className="relative w-32 aspect-[3/4] mx-auto rounded-2xl overflow-hidden border-2 border-[#E0246A] shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={myVote === 'A' ? imageAUrl : imageBUrl}
                alt={myVote === 'A' ? titleA : titleB}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#1F1A1C] text-white text-[11px] font-bold">
                Set {myVote}
              </span>
              <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-[#E0246A] text-white flex items-center justify-center shadow-sm">
                <Check className="w-4 h-4" strokeWidth={2.5} />
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="inline-block px-3 py-1 rounded-full bg-[#FDE8EF] text-[#E0246A] text-[11px] font-bold uppercase tracking-wider">
                Vote Counted
              </span>
              <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-[#1F1A1C]">
                Thanks for voting!
              </h1>
              <p className="text-xs sm:text-sm text-stone-500 max-w-xs mx-auto">
                Your pick for <span className="font-semibold text-[#1F1A1C]">Set {myVote}</span> is in. Curious how these look on your own hand?
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <Link
                href="/tryon"
                className="w-full h-12 rounded-2xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-sm font-semibold flex items-center justify-center gap-2 transition active:scale-95 shadow-sm"
              >
                <Hand className="w-4 h-4" />
                Try On Your Own Hand →
              </Link>
              <Link
                href="/explore"
                className="w-full h-10 rounded-xl bg-stone-100 hover:bg-stone-200/70 text-[#1F1A1C] text-xs font-semibold flex items-center justify-center transition"
              >
                Explore Trending Nail Sets
              </Link>
            </div>
          </div>
        ) : (
          <>
            <span className="px-3 py-1 rounded-full bg-white border border-rose-200/70 text-[11px] font-semibold tracking-wider uppercase text-[#E0246A] mb-3 shadow-2xs">
              Nail Poll
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-center text-[#1F1A1C] mb-2">
              Which set should I get?
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 text-center mb-6">
              Tap your favorite below to cast your vote.
            </p>

            {/* Side-by-Side Voting Cards */}
            <div className="w-full grid grid-cols-2 gap-3 sm:gap-5 mb-8">
              {[
                { key: 'A' as const, url: imageAUrl, title: titleA, accent: false },
                { key: 'B' as const, url: imageBUrl, title: titleB, accent: true },
              ].map((opt) => (
                <div
                  key={opt.key}
                  className="bg-white rounded-3xl border border-stone-200/80 p-2 sm:p-3 flex flex-col transition-all shadow-sm"
                >
                  <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-stone-100 mb-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={opt.url}
                      alt={opt.title}
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-xl text-xs font-bold text-white shadow-sm ${
                        opt.accent ? 'bg-[#E0246A]' : 'bg-[#1F1A1C]'
                      }`}
                    >
                      {opt.key}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isVoting}
                    onClick={() => handleVote(opt.key)}
                    className={`w-full h-11 rounded-2xl text-white text-sm font-semibold transition active:scale-95 cursor-pointer shadow-xs ${
                      opt.accent
                        ? 'bg-[#E0246A] hover:bg-[#BE185D]'
                        : 'bg-[#1F1A1C] hover:bg-stone-800'
                    }`}
                  >
                    Vote {opt.key}
                  </button>
                </div>
              ))}
            </div>

            {/* Viral Loop Conversion CTA */}
            <div className="w-full bg-white rounded-3xl border border-stone-200/80 p-5 text-center shadow-2xs mt-auto">
              <p className="text-sm font-semibold text-[#1F1A1C] mb-1">
                Want to see nails on your own hand?
              </p>
              <p className="text-xs text-stone-500 mb-4">
                Upload any inspo photo and try it on in seconds — free, no app download needed.
              </p>
              <Link
                href="/tryon"
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-sm font-semibold transition active:scale-95 shadow-xs"
              >
                <Hand className="w-4 h-4" />
                Try On Your Own Hand →
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
