'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Copy,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  CreatedPollItem,
  mergePollItems,
  PollResultsDetail,
  readStoredPolls,
  saveStoredPolls,
} from '@/lib/polls/client-history';

interface AskFriendsResultsViewProps {
  pollId: string | null;
  userId?: string | null;
  onBackToAskFriends: () => void;
  onSelectPoll?: (pollId: string) => void;
}

export function AskFriendsResultsView({
  pollId,
  userId = null,
  onBackToAskFriends,
  onSelectPoll,
}: AskFriendsResultsViewProps) {
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(userId);
  const [results, setResults] = useState<PollResultsDetail | null>(null);
  const [recentPolls, setRecentPolls] = useState<CreatedPollItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(pollId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const loadPageData = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        let activeUserId = userId;
        if (!activeUserId) {
          const supabase = getSupabaseBrowserClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          activeUserId = user?.id ?? null;
        }
        setResolvedUserId(activeUserId);

        const localStored = readStoredPolls(activeUserId);
        if (localStored.length > 0) {
          setRecentPolls((prev) => mergePollItems(prev, localStored));
        }

        const [resultsRes, listRes] = await Promise.all([
          pollId
            ? fetch(`/api/polls/${encodeURIComponent(pollId)}/results`, { cache: 'no-store' })
            : Promise.resolve(null),
          fetch('/api/polls', { cache: 'no-store' }).catch(() => null),
        ]);

        let updatedItem: CreatedPollItem | null = null;

        if (pollId) {
          if (!resultsRes) {
            setResults(null);
            setError('Could not load poll results right now.');
          } else {
            const json = (await resultsRes.json().catch(() => null)) as
              | (PollResultsDetail & { error?: string })
              | null;

            if (!resultsRes.ok || !json?.id) {
              setResults(null);
              setError(
                json?.error ||
                  (resultsRes.status === 401 || resultsRes.status === 403
                    ? 'Only the creator who generated this poll can view results here.'
                    : resultsRes.status === 404
                      ? 'We could not find this poll.'
                      : 'Could not load poll results right now.')
              );
            } else {
              setResults(json);
              updatedItem = {
                id: json.id,
                path: json.path,
                titleA: json.titleA,
                titleB: json.titleB,
                votesA: json.votesA,
                votesB: json.votesB,
                createdAt: json.createdAt,
              };
            }
          }
        } else {
          setResults(null);
        }

        let serverList: CreatedPollItem[] = [];
        if (listRes?.ok) {
          const listJson = (await listRes.json().catch(() => null)) as {
            polls?: CreatedPollItem[];
          } | null;
          if (Array.isArray(listJson?.polls)) {
            serverList = listJson.polls;
          }
        }

        const merged = mergePollItems(
          updatedItem ? [updatedItem] : [],
          serverList,
          readStoredPolls(activeUserId)
        );
        setRecentPolls(merged);
        if (merged.length > 0) {
          saveStoredPolls(activeUserId, merged);
        }
      } catch {
        setError('Network error while loading poll results.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [pollId, userId]
  );

  useEffect(() => {
    setResults((prev) => (prev?.id === pollId ? prev : null));
    void loadPageData(false);
  }, [pollId, loadPageData]);

  const handleCopyVoterLink = async () => {
    if (!results?.path) return;
    const fullUrl = `${window.location.origin}${results.path}`;
    await navigator.clipboard.writeText(fullUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const votesA = results?.votesA || 0;
  const votesB = results?.votesB || 0;
  const totalVotes = votesA + votesB;
  const pctA = totalVotes > 0 ? Math.round((votesA / totalVotes) * 100) : 0;
  const pctB = totalVotes > 0 ? Math.round((votesB / totalVotes) * 100) : 0;
  const isTie = votesA === votesB;
  const leadingText =
    totalVotes === 0 ? 'Waiting' : isTie ? 'Tie' : votesA > votesB ? 'Set A' : 'Set B';
  const marginVotes = Math.abs(votesA - votesB);

  const otherPolls = recentPolls.filter((item) => item.id !== pollId);

  const breakdown = results
    ? [
        {
          key: 'A',
          label: 'Set A',
          title: results.titleA,
          imageUrl: results.imageAUrl,
          votes: votesA,
          pct: pctA,
          isLeader: totalVotes > 0 && votesA > votesB,
        },
        {
          key: 'B',
          label: 'Set B',
          title: results.titleB,
          imageUrl: results.imageBUrl,
          votes: votesB,
          pct: pctB,
          isLeader: totalVotes > 0 && votesB > votesA,
        },
      ]
    : [];

  return (
    <div className="w-full space-y-5 animate-in fade-in duration-200">
      {/* Page Header Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-stone-200/80 pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackToAskFriends}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              Back to Ask Friends
            </button>
            <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-berry-dark">
              <BarChart3 aria-hidden="true" className="size-3.5" />
              Poll Results
            </span>
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-stone-900">
            Which set should I get?
          </h1>
          {results && (
            <p className="text-xs sm:text-sm text-stone-500">
              {results.titleA} vs {results.titleB}
              <span className="mx-1.5 text-stone-300">·</span>
              <span className="tabular-nums">{results.path}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          {results && (
            <button
              type="button"
              onClick={() => void handleCopyVoterLink()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check aria-hidden="true" className="size-3.5 text-emerald-600" />
                  Copied Link
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" className="size-3.5" />
                  Copy Voter Link
                </>
              )}
            </button>
          )}
          {pollId && (
            <button
              type="button"
              onClick={() => void loadPageData(true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-berry-soft px-3.5 text-xs font-semibold text-berry-dark hover:bg-pink-100 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-3.5 ${isLoading || isRefreshing ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {isLoading && !results ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">Loading private poll results</span>
          <div className="grid grid-cols-3 gap-3">
            <div className="h-20 rounded-2xl border border-stone-200/80 bg-white animate-pulse" />
            <div className="h-20 rounded-2xl border border-stone-200/80 bg-white animate-pulse" />
            <div className="h-20 rounded-2xl border border-stone-200/80 bg-white animate-pulse" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-96 rounded-3xl border border-stone-200/80 bg-white animate-pulse" />
            <div className="h-96 rounded-3xl border border-stone-200/80 bg-white animate-pulse" />
          </div>
        </div>
      ) : !pollId ? (
        <div className="rounded-3xl border border-stone-200/80 bg-white p-6 text-center space-y-4">
          <p className="text-sm text-stone-600">
            Select a poll below or create a new poll on the Ask Friends page.
          </p>
          {recentPolls.length > 0 ? (
            <div className="mx-auto max-w-xl space-y-2 text-left">
              {recentPolls.map((item) => {
                const count = (item.votesA || 0) + (item.votesB || 0);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPoll?.(item.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] px-4 py-3 text-left hover:border-pink-200 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-stone-900">
                        {item.titleA} vs {item.titleB}
                      </p>
                      <p className="text-xs tabular-nums text-stone-500">
                        {item.path} · {count} {count === 1 ? 'vote' : 'votes'}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-berry-soft px-2.5 py-1 text-xs font-semibold text-berry-dark">
                      View Results
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              onClick={onBackToAskFriends}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-berry px-4 text-xs font-semibold text-white hover:bg-berry-dark cursor-pointer"
            >
              Go to Ask Friends
            </button>
          )}
        </div>
      ) : error && !results ? (
        <div className="rounded-3xl border border-rose-200 bg-rose-50/70 p-6 text-center space-y-3">
          <p role="alert" className="text-sm font-medium text-rose-700">
            {error}
          </p>
          <button
            type="button"
            onClick={onBackToAskFriends}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-white border border-stone-200 px-4 text-xs font-semibold text-stone-800 hover:bg-stone-50 cursor-pointer"
          >
            Back to Ask Friends
          </button>
        </div>
      ) : results ? (
        <div className="space-y-5">
          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            <div className="rounded-2xl border border-stone-200/80 bg-white p-3.5 sm:p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                <Users aria-hidden="true" className="size-3.5 text-berry-dark" />
                Total Votes
              </div>
              <p className="mt-1.5 text-xl sm:text-2xl font-semibold tabular-nums text-stone-900">
                {totalVotes}
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200/80 bg-white p-3.5 sm:p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                <Trophy aria-hidden="true" className="size-3.5 text-berry-dark" />
                Leading
              </div>
              <p className="mt-1.5 truncate text-xl sm:text-2xl font-semibold text-stone-900">
                {leadingText}
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200/80 bg-white p-3.5 sm:p-4">
              <div className="text-xs font-medium text-stone-500">Lead Margin</div>
              <p className="mt-1.5 text-xl sm:text-2xl font-semibold tabular-nums text-stone-900">
                {marginVotes} {marginVotes === 1 ? 'vote' : 'votes'}
              </p>
            </div>
          </div>

          {/* Side-by-Side Visual Vote Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {breakdown.map((item) => (
              <section
                key={item.key}
                className={`rounded-3xl border bg-white p-3.5 sm:p-4 transition-colors ${
                  item.isLeader ? 'border-pink-200 shadow-sm' : 'border-stone-200/80'
                }`}
              >
                <div className="relative overflow-hidden rounded-2xl border border-stone-200/80 bg-stone-100">
                  <img
                    src={item.imageUrl}
                    alt={`${item.label}: ${item.title}`}
                    className="aspect-[4/5] max-h-[380px] w-full object-cover"
                  />
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span className="rounded-lg bg-stone-900/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur-xs">
                      {item.label}
                    </span>
                    {item.isLeader && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-berry px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
                        <Trophy aria-hidden="true" className="size-3" />
                        Leading
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3.5 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="truncate text-base font-semibold text-stone-900">
                      {item.title}
                    </h2>
                    <span className="shrink-0 text-xl font-semibold tabular-nums text-stone-900">
                      {item.pct}%
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.isLeader ? 'bg-berry' : 'bg-stone-400'
                      }`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>

                  <p className="text-xs font-medium tabular-nums text-stone-500">
                    {item.votes} {item.votes === 1 ? 'vote' : 'votes'}
                  </p>
                </div>
              </section>
            ))}
          </div>

          {/* Quick Switcher for Creator's Other Polls */}
          {otherPolls.length > 0 && onSelectPoll && (
            <div className="rounded-3xl border border-stone-200/80 bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Your Other Polls
                </p>
                <span className="text-xs tabular-nums text-stone-500">{otherPolls.length}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {otherPolls.map((item) => {
                  const votes = (item.votesA || 0) + (item.votesB || 0);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectPoll(item.id)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-[#FAF9F6] px-3 py-2 text-left hover:border-pink-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-stone-900">
                          {item.titleA} vs {item.titleB}
                        </p>
                        <p className="truncate text-[11px] tabular-nums text-stone-500">
                          {item.path} · {votes} {votes === 1 ? 'vote' : 'votes'}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-berry-soft px-2 py-0.5 text-[11px] font-semibold text-berry-dark">
                        Open
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Signed-in / guest context indicator (subtle) */}
          <p className="text-center text-[11px] text-stone-500">
            {resolvedUserId
              ? 'Private to your Finglora account · Vote counts are hidden from public voter links.'
              : 'Private to this browser session · Vote counts are hidden from public voter links.'}
          </p>
        </div>
      ) : null}
    </div>
  );
}
