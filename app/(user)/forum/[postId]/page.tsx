import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { MessagesSquare, TrendingUp } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getForumPostDetail,
  getForumComments,
  getWeeklyHits,
  PostDetailHeader,
  CommentSection,
  WeeklyHitsSidebar,
} from "@/features/forum";

type Props = {
  params: Promise<{ postId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { postId } = await params;
  const post = await getForumPostDetail(postId);

  if (!post) {
    return { title: "Kiriman Tidak Ditemukan · Forum Tanera" };
  }

  const kindLabel = post.kind === "tip" ? "Tips" : "Diskusi";
  const description =
    post.body.slice(0, 155).trim() + (post.body.length > 155 ? "..." : "");

  return {
    title: `${post.title} · ${kindLabel} Forum Tanera`,
    description,
    robots: { index: false },
  };
}

export default async function ForumPostPage({ params }: Props) {
  const { postId } = await params;

  const [post, comments, currentUser, weeklyHits] = await Promise.all([
    getForumPostDetail(postId),
    getForumComments(postId),
    getCurrentUser(),
    getWeeklyHits(5),
  ]);

  if (!post) {
    notFound();
  }

  const totalComments = comments.reduce((acc, c) => acc + 1 + c.replies.length, 0);

  return (
    <div className="space-y-6">
      {/* Judul halaman ringkas di atas (mobile only) */}
      <div className="flex items-center gap-2 sm:hidden">
        <Link
          href="/forum"
          className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <MessagesSquare className="size-4" aria-hidden="true" />
          Forum Komunitas
        </Link>
      </div>

      {/* Layout 2 kolom di desktop */}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_340px]">
        {/* Kolom kiri: konten utama */}
        <main className="min-w-0 space-y-6">
          {/* Header post (judul, penulis, upvote) */}
          <PostDetailHeader post={post} />

          {/* Seksi komentar */}
          <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <CommentSection
              postId={post.id}
              comments={comments}
              authorId={post.author.id}
              currentUserId={currentUser?.id ?? null}
              acceptedCommentId={post.acceptedCommentId}
              postState={post.state}
            />
          </div>
        </main>

        {/* Kolom kanan: sidebar */}
        <aside className="space-y-4">
          {/* Ringkasan kiriman */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <TrendingUp className="size-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-foreground">Ringkasan Kiriman</h2>
            </div>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Jenis</dt>
                <dd className="font-medium text-foreground">
                  {post.kind === "tip" ? "Tips Berbagi" : "Tanya Masalah"}
                </dd>
              </div>
              {post.category && (
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Kategori</dt>
                  <dd className="font-medium text-foreground">{post.category.name}</dd>
                </div>
              )}
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Upvote</dt>
                <dd className="text-numeric font-semibold text-foreground">
                  {post.upvoteCount}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Komentar</dt>
                <dd className="text-numeric font-semibold text-foreground">
                  {totalComments}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Status</dt>
                <dd className="font-medium text-foreground">
                  {post.acceptedCommentId
                    ? "Solusi Terpilih"
                    : post.state === "answered_by_community"
                      ? "Dijawab Warga"
                      : post.state === "answered_by_ai"
                        ? "Dijawab AI"
                        : "Menunggu Bantuan"}
                </dd>
              </div>
            </dl>
          </div>

          {/* Weekly Hits */}
          <WeeklyHitsSidebar hits={weeklyHits} />
        </aside>
      </div>
    </div>
  );
}
