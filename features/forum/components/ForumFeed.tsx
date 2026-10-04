import type { ForumPostSummary } from "../types";
import { ForumPostCard } from "./ForumPostCard";
import { EmptyForumState } from "./EmptyForumState";

interface ForumFeedProps {
  posts: ForumPostSummary[];
  hasFilters?: boolean;
}

export function ForumFeed({ posts, hasFilters }: ForumFeedProps) {
  if (posts.length === 0) {
    return <EmptyForumState hasFilters={hasFilters} />;
  }

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <div className="flex items-center justify-between px-1 text-caption text-muted-foreground">
        <span>
          Menampilkan <strong className="text-foreground">{posts.length}</strong> topik
          diskusi
        </span>
      </div>

      <div className="space-y-3 sm:space-y-4">
        {posts.map((post) => (
          <ForumPostCard key={post.id} post={post} />
        ))}
      </div>
    </div>
  );
}
