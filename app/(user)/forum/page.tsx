import type { Metadata } from "next";
import {
  ForumHeader,
  ForumFilterBar,
  ForumFeed,
  WeeklyHitsSidebar,
  listForumPosts,
  getWeeklyHits,
  listForumCategories,
  type ForumFilterParams,
} from "@/features/forum";

export const metadata: Metadata = {
  title: "Forum Komunitas · Diskusi Pangan & Budidaya",
  description:
    "Wadah prosumer pangan Tanera berbagi tips berkebun, tanya kendala tanaman, dan berdiskusi seputar pertanian lokal.",
  robots: { index: false },
};

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function ForumPage({ searchParams }: Props) {
  const resolvedParams = await searchParams;

  const tab =
    typeof resolvedParams.tab === "string"
      ? (resolvedParams.tab as ForumFilterParams["tab"])
      : "semua";
  const sort =
    typeof resolvedParams.sort === "string"
      ? (resolvedParams.sort as ForumFilterParams["sort"])
      : "terbaru";
  const category =
    typeof resolvedParams.category === "string" ? resolvedParams.category : "semua";
  const status =
    typeof resolvedParams.status === "string"
      ? (resolvedParams.status as ForumFilterParams["status"])
      : "semua";
  const q = typeof resolvedParams.q === "string" ? resolvedParams.q : undefined;

  const filterParams: ForumFilterParams = {
    tab,
    sort,
    category,
    status,
    q,
  };

  const [posts, weeklyHits, categories] = await Promise.all([
    listForumPosts(filterParams),
    getWeeklyHits(5),
    listForumCategories(),
  ]);

  const hasFilters =
    tab !== "semua" ||
    sort !== "terbaru" ||
    category !== "semua" ||
    status !== "semua" ||
    Boolean(q);

  return (
    <div className="space-y-6">
      {/* 1. Header Forum */}
      <ForumHeader />

      {/* 2. Filter & Pencarian */}
      <ForumFilterBar categories={categories} currentFilters={filterParams} />

      {/* 3. Konten Utama: 2 Kolom di Desktop (Feed + Weekly Hits Sidebar) */}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_360px]">
        {/* Kolom Kiri: Feed Kiriman */}
        <main className="min-w-0 space-y-4">
          <ForumFeed posts={posts} hasFilters={hasFilters} />
        </main>

        {/* Kolom Kanan: Weekly Hits & Sidebar */}
        <div className="space-y-6">
          <WeeklyHitsSidebar hits={weeklyHits} />
        </div>
      </div>
    </div>
  );
}
