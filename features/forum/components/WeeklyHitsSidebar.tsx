import Link from "next/link";
import { Flame, ThumbsUp, MessageSquare, ScanLine, HelpCircle } from "lucide-react";
import type { ForumWeeklyHit } from "../types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface WeeklyHitsSidebarProps {
  hits: ForumWeeklyHit[];
}

export function WeeklyHitsSidebar({ hits }: WeeklyHitsSidebarProps) {
  return (
    <aside className="space-y-6">
      {/* Kartu Weekly Hits */}
      <Card className="border-border bg-surface shadow-sm">
        <CardHeader className="border-b border-border/80 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-md bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-400">
              <Flame className="size-4 fill-orange-500" />
            </div>
            <CardTitle className="text-base font-bold text-foreground">
              Weekly Hits
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-muted-foreground">
            Top apresiasi warga 7 hari terakhir (FRM-07)
          </CardDescription>
        </CardHeader>

        <CardContent className="divide-y divide-border/60 p-0">
          {hits.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              Belum ada kiriman terpopuler minggu ini. Jadilah yang pertama berdiskusi!
            </div>
          ) : (
            hits.map((hit, index) => {
              const rank = index + 1;
              const isTop3 = rank <= 3;

              return (
                <div
                  key={hit.postId}
                  className="p-3.5 transition-colors hover:bg-surface-muted/60 sm:p-4"
                >
                  <div className="flex items-start gap-3">
                    {/* Nomor Urut / Badge */}
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                        rank === 1 &&
                          "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
                        rank === 2 &&
                          "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
                        rank === 3 &&
                          "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
                        !isTop3 && "bg-surface-muted text-muted-foreground",
                      )}
                    >
                      {rank}
                    </span>

                    {/* Judul & Meta */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <Link
                        href={`/forum/${hit.postId}`}
                        className="line-clamp-2 text-xs font-semibold text-foreground transition-colors hover:text-primary sm:text-sm"
                      >
                        {hit.title}
                      </Link>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="truncate">{hit.authorName}</span>
                        {hit.categoryName ? <span>• {hit.categoryName}</span> : null}
                      </div>

                      <div className="flex items-center gap-2.5 pt-0.5 text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1 font-medium text-orange-600 dark:text-orange-400">
                          <ThumbsUp className="size-3" />
                          <span className="text-numeric font-semibold">
                            {hit.weeklyUpvotes}
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="size-3" />
                          <span className="text-numeric">{hit.commentCount}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Kartu Bantuan AI & Dokter Tanaman */}
      <Card className="border-border bg-brand-50/40 p-4 sm:p-5">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <ScanLine className="size-4" />
            <span>Diagnosis Hama Cepat?</span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Foto tanaman Anda di Dokter Tanaman untuk analisis organik instan atau bagikan
            hasilnya ke forum.
          </p>
          <Button
            asChild
            variant="secondary"
            size="sm"
            className="w-full gap-1.5 text-xs font-semibold"
          >
            <Link href="/dokter-tanaman">
              <ScanLine className="size-3.5" />
              <span>Buka Dokter Tanaman</span>
            </Link>
          </Button>
        </div>
      </Card>

      {/* Pedoman Komunitas */}
      <div className="space-y-1.5 rounded-lg border border-border/80 bg-surface-muted/40 p-3.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <HelpCircle className="size-3.5 text-primary" />
          <span>Etika Berbagi Warga</span>
        </div>
        <p className="text-[11px] leading-relaxed">
          Gunakan bahasa santun, beri upvote pada saran yang terbukti berhasil, dan tandai
          satu jawaban terbaik untuk memberi apresiasi poin edukasi kepada tetangga.
        </p>
      </div>
    </aside>
  );
}
