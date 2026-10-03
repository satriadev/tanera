import Link from "next/link";
import { ArrowBigUp, MessageCircle } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { Badge } from "@/components/ui/Badge";

import type { ForumWeeklyHit } from "../types";

/**
 * Weekly Hits dalam bentuk ringkas untuk beranda — FRM-07. Angka dukungan
 * dan komentar berasal dari database (`getWeeklyHits`), tidak pernah contoh.
 */
export function WeeklyHitsList({ hits }: { hits: ForumWeeklyHit[] }) {
  return (
    <ol className="grid gap-3 md:grid-cols-3">
      {hits.map((hit) => (
        <li key={hit.postId}>
          <Link
            href={`/forum/${hit.postId}`}
            className="flex h-full flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
          >
            <span className="space-y-2">
              <span className="flex flex-wrap gap-2">
                <Badge tone={hit.kind === "question" ? "warning" : "default"}>
                  {hit.kind === "question" ? "Tanya Masalah" : "Tips Berbagi"}
                </Badge>
                {hit.categoryName ? <Badge>{hit.categoryName}</Badge> : null}
              </span>
              <span className="line-clamp-2 block text-body-strong">{hit.title}</span>
              <span className="block text-caption text-muted-foreground">
                {hit.authorName} ·{" "}
                <RelativeTime value={hit.createdAt} className="text-caption" />
              </span>
            </span>
            <span className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <ArrowBigUp className="size-4" aria-hidden="true" />
                <span className="text-numeric">{hit.weeklyUpvotes}</span>
                <span className="sr-only">dukungan minggu ini</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="size-4" aria-hidden="true" />
                <span className="text-numeric">{hit.commentCount}</span>
                <span className="sr-only">komentar</span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
