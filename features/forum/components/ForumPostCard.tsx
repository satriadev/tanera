"use client";

import * as React from "react";
import Link from "next/link";
import {
  Lightbulb,
  HelpCircle,
  MessageSquare,
  Bot,
  CheckCircle2,
  ThumbsUp,
  MapPin,
  Clock,
} from "lucide-react";

import type { ForumPostSummary } from "../types";
import { toggleVoteAction } from "../server/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { TrustScore } from "@/components/shared/TrustScore";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { cn } from "@/lib/utils";

interface ForumPostCardProps {
  post: ForumPostSummary;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ForumPostCard({ post }: ForumPostCardProps) {
  const [upvoted, setUpvoted] = React.useState(Boolean(post.hasUpvoted));
  const [upvoteCount, setUpvoteCount] = React.useState(post.upvoteCount);
  const [isPending, startTransition] = React.useTransition();

  const handleToggleVote = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const previousUpvoted = upvoted;
    const previousCount = upvoteCount;

    // Optimistic UI update
    const newUpvoted = !upvoted;
    const newCount = newUpvoted ? previousCount + 1 : Math.max(0, previousCount - 1);
    setUpvoted(newUpvoted);
    setUpvoteCount(newCount);

    startTransition(async () => {
      const res = await toggleVoteAction({
        targetType: "post",
        targetId: post.id,
        postId: post.id,
      });
      if (!res.ok) {
        // Rollback jika gagal
        setUpvoted(previousUpvoted);
        setUpvoteCount(previousCount);
      }
    });
  };

  const isTip = post.kind === "tip";

  return (
    <article className="group relative rounded-xl border border-border bg-surface p-4 transition-all duration-200 hover:border-border-strong hover:shadow-sm sm:p-5">
      {/* Header Baris Penulis & Badges */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={post.author.username ? `/profil/${post.author.username}` : "#"}
            className="shrink-0 transition-opacity hover:opacity-80"
          >
            <Avatar className="size-8 border border-border sm:size-9">
              {post.author.avatarUrl ? (
                <AvatarImage src={post.author.avatarUrl} alt={post.author.fullName} />
              ) : null}
              <AvatarFallback className="bg-brand-50 text-xs font-bold text-primary">
                {initials(post.author.fullName)}
              </AvatarFallback>
            </Avatar>
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Link
                href={post.author.username ? `/profil/${post.author.username}` : "#"}
                className="truncate text-xs font-semibold text-foreground hover:text-primary sm:text-sm"
              >
                {post.author.fullName}
              </Link>
              <TrustScore
                score={post.author.trustScore}
                className="origin-left scale-90"
              />
            </div>

            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              {post.author.areaLabel ? (
                <span className="flex max-w-[120px] items-center gap-0.5 truncate sm:max-w-none">
                  <MapPin className="size-3 shrink-0 text-muted-foreground" />
                  {post.author.areaLabel}
                </span>
              ) : null}
              <span className="flex shrink-0 items-center gap-1">
                <Clock className="size-3 shrink-0" />
                <RelativeTime value={post.createdAt} variant="smart" />
              </span>
            </div>
          </div>
        </div>

        {/* Badges / Status */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {/* Tipe badge */}
          {isTip ? (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-success/25 bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">
              <Lightbulb className="size-3" />
              <span>Tips Berbagi</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-warning/30 bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-foreground">
              <HelpCircle className="size-3" />
              <span>Tanya Masalah</span>
            </span>
          )}

          {/* Kategori */}
          {post.category ? (
            <span className="inline-flex items-center whitespace-nowrap rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {post.category.name}
            </span>
          ) : null}
        </div>
      </div>

      {/* Konten Kiriman */}
      <div className="mt-3 space-y-1.5">
        <Link href={`/forum/${post.id}`} className="block focus-visible:outline-none">
          <h2 className="text-base font-bold text-foreground transition-colors group-hover:text-primary sm:text-lg">
            {post.title}
          </h2>
        </Link>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {post.body}
        </p>
      </div>

      {/* Status Penyelesaian & AI */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {post.hasAcceptedAnswer ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-success/25 bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">
            <CheckCircle2 className="size-3" />
            Solusi Terpilih
          </span>
        ) : post.state === "answered_by_community" ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-primary">
            <CheckCircle2 className="size-3" />
            Dijawab Warga
          </span>
        ) : post.state === "answered_by_ai" ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-info/25 bg-info-soft px-2 py-0.5 text-[11px] font-medium text-info">
            <Bot className="size-3" />
            Dijawab AI
          </span>
        ) : post.kind === "question" ? (
          <span className="inline-flex items-center rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-muted-foreground">
            Menunggu Bantuan
          </span>
        ) : null}
      </div>

      {/* Footer Aksi */}
      <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
        {/* Tombol Upvote & Komentar */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleVote}
            disabled={isPending}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all",
              upvoted
                ? "border-primary bg-brand-50 font-semibold text-primary"
                : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:bg-surface-muted hover:text-foreground",
            )}
            aria-label={`Upvote kiriman (${upvoteCount})`}
          >
            <ThumbsUp
              className={cn(
                "size-3.5 transition-transform active:scale-125",
                upvoted && "fill-primary text-primary",
              )}
            />
            <span className="text-numeric">{upvoteCount}</span>
          </button>

          <Link
            href={`/forum/${post.id}`}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-border-strong hover:bg-surface-muted hover:text-foreground"
          >
            <MessageSquare className="size-3.5" />
            <span className="text-numeric">{post.commentCount}</span>
            <span className="hidden sm:inline">Komentar</span>
          </Link>
        </div>

        {/* Link Detail Kiriman */}
        <Link
          href={`/forum/${post.id}`}
          className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
        >
          Lihat Diskusi &rarr;
        </Link>
      </div>
    </article>
  );
}
