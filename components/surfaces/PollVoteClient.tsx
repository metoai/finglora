'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Hand } from 'lucide-react';
import posthog from 'posthog-js';
import { BrandLogo } from '@/components/common/BrandLogo';

interface PollVoteClientProps {
  pollId: string;
  imageAUrl: string;
  imageBUrl: string;
  titleA: string;
  titleB: string;
}

export default function PollVoteClient({
  pollId,
  imageAUrl,
  imageBUrl,
  titleA,
  titleB,
}: PollVoteClientProps) {
  const [myVote, setMyVote] = useState<'A' | 'B' | null>(null);
  const [isVoting, setIsVoting] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(`finglora_poll_vote_${pollId}`);
    if (saved === 'A' || saved === 'B') {
      setMyVote(saved);
    }
  }, [pollId]);

  const handleVote = async (choice: 'A' | 'B') => {
    if (myVote || isVoting) return;
    setIsVoting(true);
    try {
      const res = await fetch(`/api/polls/${pollId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice }),
      });
      if (res.ok) {
        posthog.capture('poll_voted', { poll_id: pollId, choice });
        setMyVote(choice);
        localStorage.setItem(`finglora_poll_vote_${pollId}`, choice);
      }
    } finally {
      setIsVoting(false);
    }
  };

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
                href="/free-tryon"
                className="w-full h-12 rounded-2xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-sm font-semibold flex items-center justify-center gap-2 transition active:scale-95 shadow-sm"
              >
                <Hand className="w-4 h-4" />
                Try On Your Own Hand →
              </Link>
              <Link
                href="/#try-on"
                className="w-full h-10 rounded-xl bg-stone-100 hover:bg-stone-200/70 text-[#1F1A1C] text-xs font-semibold flex items-center justify-center transition"
              >
                Explore Nail Looks on Finglora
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
                Upload any inspo photo and try it on in seconds, free with no app download needed.
              </p>
              <Link
                href="/free-tryon"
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
