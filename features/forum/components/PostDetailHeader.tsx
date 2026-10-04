"use client";

import * as React from "react";
import Link from "next/link";
import {
  Lightbulb,
  HelpCircle,
  MessageSquare,
  ThumbsUp,
  CheckCircle2,
  Bot,
  MapPin,
  Clock,
  ChevronLeft,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { TrustScore } from "@/components/shared/TrustScore";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { cn } from "@/lib/utils";
import type { ForumPost } from "../types";
import { ReportButton } from "@/features/moderation";

import { toggleVoteAction } from "../server/actions";

interface PostDetailHeaderProps {
  post: ForumPost;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function PostDetailHeader({ post }: PostDetailHeaderProps) {
  const [upvoted, setUpvoted] = React.useState(Boolean(post.hasUpvoted));
  const [upvoteCount, setUpvoteCount] = React.useState(post.upvoteCount);
  const [isPending, startTransition] = React.useTransition();

  const isTip = post.kind === "tip";

  const handleToggleVote = () => {
    const prev = upvoted;
    const prevCount = upvoteCount;
    setUpvoted(!prev);
    setUpvoteCount(prev ? Math.max(0, prevCount - 1) : prevCount + 1);

    startTransition(async () => {
      const res = await toggleVoteAction({
        targetType: "post",
        targetId: post.id,
        postId: post.id,
      });
      if (!res.ok) {
        setUpvoted(prev);
        setUpvoteCount(prevCount);
      }
    });
  };

  return (
    <article className="space-y-5">
      {/* Breadcrumb & kembali */}
      <nav aria-label="Navigasi balik" className="flex items-center gap-1.5">
        <Link
          href="/forum"
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Forum Komunitas
        </Link>
        <span className="text-muted-foreground" aria-hidden="true">
          /
        </span>
        <span className="max-w-[200px] truncate text-sm text-foreground sm:max-w-xs">
          {post.title}
        </span>
      </nav>

      {/* Card utama kiriman */}
      <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        {/* Badges baris atas */}
        <div className="flex flex-wrap items-center gap-2">
          {isTip ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success-soft px-3 py-1 text-xs font-semibold text-success">
              <Lightbulb className="size-3.5" aria-hidden="true" />
              Tips Berbagi
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning-soft px-3 py-1 text-xs font-semibold text-foreground">
              <HelpCircle className="size-3.5" aria-hidden="true" />
              Tanya Masalah
            </span>
          )}

          {post.category && (
            <span className="inline-flex items-center rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {post.category.name}
            </span>
          )}

          {/* Status */}
          {post.acceptedCommentId ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-primary">
              <CheckCircle2 className="size-3.5" />
              Solusi Terpilih
            </span>
          ) : post.state === "answered_by_community" ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-primary/20 bg-brand-50 px-2.5 py-1 text-xs font-medium text-primary">
              <CheckCircle2 className="size-3.5" />
              Dijawab Warga
            </span>
          ) : post.state === "answered_by_ai" ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-info/20 bg-info/5 px-2.5 py-1 text-xs font-medium text-info">
              <Bot className="size-3.5" />
              Dijawab AI
            </span>
          ) : post.kind === "question" ? (
            <span className="inline-flex items-center rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs text-muted-foreground">
              Menunggu Bantuan
            </span>
          ) : null}
        </div>

        {/* Judul */}
        <h1 className="mt-4 text-xl font-bold leading-snug text-foreground sm:text-2xl">
          {post.title}
        </h1>

        {/* Penulis */}
        <div className="mt-4 flex items-center gap-3">
          <Link
            href={post.author.username ? `/profil/${post.author.username}` : "#"}
            className="shrink-0 transition-opacity hover:opacity-80"
          >
            <Avatar className="size-10 border border-border">
              {post.author.avatarUrl && (
                <AvatarImage src={post.author.avatarUrl} alt={post.author.fullName} />
              )}
              <AvatarFallback className="bg-brand-50 text-sm font-bold text-primary">
                {initials(post.author.fullName)}
              </AvatarFallback>
            </Avatar>
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Link
                href={post.author.username ? `/profil/${post.author.username}` : "#"}
                className="text-sm font-semibold text-foreground hover:text-primary"
              >
                {post.author.fullName}
              </Link>
              <TrustScore
                score={post.author.trustScore}
                className="origin-left scale-90"
              />
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {post.author.areaLabel && (
                <span className="flex items-center gap-1">
                  <MapPin className="size-3" />
                  {post.author.areaLabel}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Clock className="size-3" />
                <RelativeTime value={post.createdAt} variant="smart" />
              </span>
            </div>
          </div>
        </div>

        {/* Garis pemisah */}
        <div className="my-5 border-t border-border" />

        {/* Isi kiriman */}
        <div className="prose prose-stone max-w-none text-sm leading-relaxed text-foreground sm:text-base">
          <p className="whitespace-pre-line">{post.body}</p>
        </div>

        {/* Footer: Upvote + Komentar */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border/70 pt-4">
          <button
            type="button"
            onClick={handleToggleVote}
            disabled={isPending}
            aria-label={`Upvote kiriman (${upvoteCount})`}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-all",
              upvoted
                ? "border-primary bg-brand-50 text-primary"
                : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:bg-surface-muted hover:text-foreground",
            )}
          >
            <ThumbsUp
              className={cn(
                "size-4 transition-transform active:scale-125",
                upvoted && "fill-primary",
              )}
            />
            <span className="text-numeric">{upvoteCount}</span>
            <span>Upvote</span>
          </button>

          <span className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-muted-foreground">
            <MessageSquare className="size-4" aria-hidden="true" />
            <span className="text-numeric">{post.commentCount}</span>
            <span>Komentar</span>
          </span>

          <ReportButton targetType="forum_post" targetId={post.id} className="ml-auto" />
        </div>
      </div>
    </article>
  );
}
