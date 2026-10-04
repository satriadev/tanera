"use client";

import * as React from "react";
import {
  ThumbsUp,
  CheckCircle2,
  Bot,
  CornerDownRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { TrustScore } from "@/components/shared/TrustScore";
import { AiNotice } from "@/components/shared/AiNotice";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { cn } from "@/lib/utils";
import { ReportButton } from "@/features/moderation";
import type { ForumComment } from "../types";
import {
  toggleVoteAction,
  addForumCommentAction,
  acceptForumAnswerAction,
} from "../server/actions";

interface CommentSectionProps {
  postId: string;
  comments: ForumComment[];
  authorId: string;
  currentUserId: string | null;
  acceptedCommentId: string | null;
  postState: string;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/* ── Kotak balas / komentar baru ─────────────────────────────────────────── */

interface CommentBoxProps {
  postId: string;
  parentId?: string | null;
  onSuccess?: () => void;
  onCancel?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
}

function CommentBox({
  postId,
  parentId,
  onSuccess,
  onCancel,
  placeholder = "Tulis komentar Anda...",
  autoFocus = false,
}: CommentBoxProps) {
  const [body, setBody] = React.useState("");
  const [isPending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setError(null);

    startTransition(async () => {
      const res = await addForumCommentAction({
        postId,
        parentId: parentId ?? null,
        body,
      });

      if (!res.ok) {
        setError(res.message);
        return;
      }

      setBody("");
      onSuccess?.();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <Textarea
        ref={textareaRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder}
        rows={parentId ? 3 : 4}
        maxLength={2000}
        invalid={Boolean(error)}
        className="resize-none text-sm"
        aria-label="Isi komentar"
      />
      {error && (
        <p className="flex items-center gap-1.5 text-xs text-danger">
          <AlertCircle className="size-3.5" aria-hidden="true" />
          {error}
        </p>
      )}
      <div className="flex items-center justify-between">
        <span
          className={cn(
            "text-xs tabular-nums",
            body.length > 1800 ? "text-warning" : "text-muted-foreground",
          )}
        >
          {body.length}/2000
        </span>
        <div className="flex gap-2">
          {onCancel && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCancel}
              disabled={isPending}
            >
              Batal
            </Button>
          )}
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isPending || !body.trim()}
            className="gap-1.5"
          >
            {isPending && <Loader2 className="size-3.5 animate-spin" />}
            {isPending ? "Mengirim..." : parentId ? "Balas" : "Kirim Komentar"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/* ── Satu komentar (bisa punya replies) ──────────────────────────────────── */

interface CommentItemProps {
  comment: ForumComment;
  postId: string;
  authorId: string;
  currentUserId: string | null;
  acceptedCommentId: string | null;
  isReply?: boolean;
  postState: string;
}

function CommentItem({
  comment,
  postId,
  authorId,
  currentUserId,
  acceptedCommentId,
  isReply = false,
  postState,
}: CommentItemProps) {
  const [upvoted, setUpvoted] = React.useState(Boolean(comment.hasUpvoted));
  const [upvoteCount, setUpvoteCount] = React.useState(comment.upvoteCount);
  const [isPendingVote, startVoteTransition] = React.useTransition();
  const [isPendingAccept, startAcceptTransition] = React.useTransition();
  const [isAccepted, setIsAccepted] = React.useState(comment.isAccepted);
  const [showReplyBox, setShowReplyBox] = React.useState(false);

  const isAuthor = currentUserId === authorId;
  // FRM-06: hanya komentar warga (bukan AI, bukan milik penulis sendiri),
  // tingkat pertama. Tidak dapat dibatalkan — poin sudah diberikan.
  const isAcceptable =
    isAuthor &&
    !comment.isAiGenerated &&
    comment.author.id !== currentUserId &&
    !isReply &&
    !isAccepted &&
    postState !== "closed";

  const handleVote = () => {
    const prev = upvoted;
    const prevCount = upvoteCount;
    setUpvoted(!prev);
    setUpvoteCount(prev ? Math.max(0, prevCount - 1) : prevCount + 1);

    startVoteTransition(async () => {
      const res = await toggleVoteAction({
        targetType: "comment",
        targetId: comment.id,
        postId,
      });
      if (!res.ok) {
        setUpvoted(prev);
        setUpvoteCount(prevCount);
      }
    });
  };

  const handleAccept = () => {
    setIsAccepted(true);
    startAcceptTransition(async () => {
      const res = await acceptForumAnswerAction({ postId, commentId: comment.id });
      if (!res.ok) setIsAccepted(false);
    });
  };

  return (
    <div
      className={cn(
        "group",
        isReply && "ml-3.5 border-l-2 border-border/70 pl-2 sm:ml-8 sm:pl-3 md:ml-12",
      )}
    >
      <div
        className={cn(
          "rounded-xl border p-3.5 transition-colors sm:p-4",
          isAccepted ? "border-primary/30 bg-brand-50" : "border-border bg-surface",
          comment.isAiGenerated && "border-info/30 bg-info/5",
        )}
      >
        {/* Header komentar */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar className="size-8 shrink-0 border border-border">
              {comment.author.avatarUrl && (
                <AvatarImage
                  src={comment.author.avatarUrl}
                  alt={comment.author.fullName}
                />
              )}
              <AvatarFallback className="bg-brand-50 text-xs font-bold text-primary">
                {comment.isAiGenerated ? "AI" : initials(comment.author.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-xs font-semibold text-foreground sm:text-sm">
                  {comment.isAiGenerated ? "Tanera AI" : comment.author.fullName}
                </span>
                {!comment.isAiGenerated && (
                  <TrustScore
                    score={comment.author.trustScore}
                    className="origin-left scale-90"
                  />
                )}
                {comment.isAiGenerated && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-info/30 bg-info/10 px-1.5 py-0.5 text-[10px] font-medium text-info">
                    <Bot className="size-3" />
                    AI
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                <RelativeTime value={comment.createdAt} variant="smart" />
              </p>
            </div>
          </div>

          {/* Badge Jawaban Terpilih */}
          {isAccepted && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-primary/30 bg-brand-50 px-2 py-1 text-[11px] font-semibold text-primary">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Jawaban Terpilih</span>
            </span>
          )}
        </div>

        {/* Isi komentar — jawaban AI wajib dibungkus AiNotice (FRM-05). */}
        {comment.isAiGenerated ? (
          <AiNotice feature="forumAssistant" className="mt-3">
            <p className="whitespace-pre-line">{comment.body}</p>
          </AiNotice>
        ) : (
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground">
            {comment.body}
          </p>
        )}

        {/* Footer aksi */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
          {/* Upvote */}
          <button
            type="button"
            onClick={handleVote}
            disabled={isPendingVote || !currentUserId}
            aria-label={`Upvote komentar (${upvoteCount})`}
            className={cn(
              "flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all",
              upvoted
                ? "border-primary bg-brand-50 text-primary"
                : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
              (!currentUserId || isPendingVote) && "cursor-not-allowed opacity-50",
            )}
          >
            <ThumbsUp
              className={cn(
                "size-3.5 transition-transform active:scale-110",
                upvoted && "fill-primary",
              )}
            />
            <span className="text-numeric">{upvoteCount}</span>
          </button>

          {/* Balas (hanya untuk komentar depth 0 dan user login) */}
          {!isReply && currentUserId && !comment.isAiGenerated && (
            <button
              type="button"
              onClick={() => setShowReplyBox((v) => !v)}
              className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground transition-all hover:border-border-strong hover:text-foreground"
            >
              <CornerDownRight className="size-3.5" aria-hidden="true" />
              Balas
            </button>
          )}

          {/* Laporkan — FRM-10. Bukan untuk komentar sendiri atau jawaban AI. */}
          {currentUserId &&
          !comment.isAiGenerated &&
          comment.author.id !== currentUserId ? (
            <ReportButton targetType="forum_comment" targetId={comment.id} />
          ) : null}

          {/* Tandai Jawaban Terpilih */}
          {isAcceptable && (
            <button
              type="button"
              onClick={handleAccept}
              disabled={isPendingAccept}
              className={cn(
                "ml-auto flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all",
                isAccepted
                  ? "border-primary/40 bg-brand-50 text-primary hover:bg-brand-100"
                  : "border-dashed border-border bg-surface text-muted-foreground hover:border-primary/50 hover:text-primary",
              )}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              Tandai Jawaban
            </button>
          )}
        </div>
      </div>

      {/* Kotak balas */}
      {showReplyBox && (
        <div className="ml-3.5 mt-2 sm:ml-8 md:ml-12">
          <CommentBox
            postId={postId}
            parentId={comment.id}
            autoFocus
            placeholder={`Balas ${comment.author.fullName}...`}
            onSuccess={() => setShowReplyBox(false)}
            onCancel={() => setShowReplyBox(false)}
          />
        </div>
      )}

      {/* Replies (depth 1) */}
      {comment.replies.length > 0 && (
        <div className="mt-3 space-y-2.5">
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              postId={postId}
              authorId={authorId}
              currentUserId={currentUserId}
              acceptedCommentId={acceptedCommentId}
              isReply
              postState={postState}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Seksi komentar lengkap ──────────────────────────────────────────────── */

export function CommentSection({
  postId,
  comments,
  authorId,
  currentUserId,
  acceptedCommentId,
  postState,
}: CommentSectionProps) {
  return (
    <section aria-label="Komentar" className="space-y-4">
      <h2 className="text-base font-bold text-foreground sm:text-lg">
        {comments.length > 0
          ? `${comments.reduce((acc, c) => acc + 1 + c.replies.length, 0)} Komentar`
          : "Belum Ada Komentar"}
      </h2>

      {/* Form komentar baru */}
      {currentUserId ? (
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="mb-3 text-xs font-semibold text-muted-foreground">
            Tulis komentar Anda
          </p>
          <CommentBox
            postId={postId}
            placeholder="Bagikan pendapat, pengalaman, atau jawaban Anda..."
          />
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface-muted px-4 py-5 text-center text-sm text-muted-foreground">
          <a href="/auth/masuk" className="font-semibold text-primary hover:underline">
            Masuk
          </a>{" "}
          untuk ikut berdiskusi.
        </div>
      )}

      {/* Daftar komentar */}
      {comments.length > 0 ? (
        <div className="space-y-3">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              postId={postId}
              authorId={authorId}
              currentUserId={currentUserId}
              acceptedCommentId={acceptedCommentId}
              postState={postState}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border py-10 text-center">
          <p className="text-sm text-muted-foreground">
            Jadilah yang pertama memberi komentar.
          </p>
        </div>
      )}
    </section>
  );
}
