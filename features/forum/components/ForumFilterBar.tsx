"use client";

import * as React from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  Flame,
  Sparkles,
  Clock,
  HelpCircle,
  X,
} from "lucide-react";

import { FORUM_TABS, FORUM_SORT_OPTIONS, FORUM_STATUS_OPTIONS } from "../constants";
import type { ForumCategory, ForumFilterParams } from "../types";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface ForumFilterBarProps {
  categories: ForumCategory[];
  currentFilters: ForumFilterParams;
}

export function ForumFilterBar({ categories, currentFilters }: ForumFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [searchQuery, setSearchQuery] = React.useState(currentFilters.q ?? "");
  const [showMobileFilters, setShowMobileFilters] = React.useState(false);

  const activeTab = currentFilters.tab ?? "semua";
  const activeSort = currentFilters.sort ?? "terbaru";
  const activeCategory = currentFilters.category ?? "semua";
  const activeStatus = currentFilters.status ?? "semua";

  // Memperbarui URL search params
  const updateQuery = (updates: Partial<ForumFilterParams>) => {
    const params = new URLSearchParams(searchParams.toString());

    Object.entries(updates).forEach(([key, value]) => {
      if (value && value !== "semua" && value !== "terbaru") {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });

    router.push(`${pathname}?${params.toString()}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateQuery({ q: searchQuery.trim() });
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    updateQuery({ q: "" });
  };

  const hasActiveFilters =
    activeTab !== "semua" ||
    activeSort !== "terbaru" ||
    activeCategory !== "semua" ||
    activeStatus !== "semua" ||
    Boolean(currentFilters.q);

  const resetAllFilters = () => {
    setSearchQuery("");
    router.push(pathname);
  };

  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5">
      {/* 1. Baris Tab Utama */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {FORUM_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => updateQuery({ tab: tab.id })}
                className={cn(
                  "flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-caption font-semibold transition-all sm:text-sm",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-muted text-muted-foreground hover:bg-surface-brand hover:text-primary",
                )}
              >
                {tab.id === "tips" ? <Sparkles className="size-3.5" /> : null}
                {tab.id === "tanya" ? <HelpCircle className="size-3.5" /> : null}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tombol Toggle Filter Tambahan di Mobile */}
        <div className="flex items-center gap-2 sm:hidden">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowMobileFilters(!showMobileFilters)}
            className="h-8 gap-1.5 text-caption"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Filter</span>
          </Button>
        </div>
      </div>

      {/* 2. Baris Pencarian & Kontrol Filter */}
      <div
        className={cn(
          "space-y-3 sm:block",
          showMobileFilters ? "block" : "hidden sm:block",
        )}
      >
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
          {/* Kolom Pencarian */}
          <form onSubmit={handleSearchSubmit} className="relative">
            <Input
              type="text"
              placeholder="Cari judul, tips, hama, pupuk..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              iconLeft={Search}
              className="h-9 text-caption sm:text-sm"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </form>

          {/* Pemilih Kategori */}
          <select
            value={activeCategory}
            onChange={(e) => updateQuery({ category: e.target.value })}
            className="h-9 rounded-md border border-input bg-surface px-3 py-1 text-caption font-medium text-foreground transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:text-sm"
            aria-label="Filter kategori forum"
          >
            <option value="semua">Semua Komoditas</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          {/* Pemilih Status */}
          <select
            value={activeStatus}
            onChange={(e) =>
              updateQuery({ status: e.target.value as ForumFilterParams["status"] })
            }
            className="h-9 rounded-md border border-input bg-surface px-3 py-1 text-caption font-medium text-foreground transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:text-sm"
            aria-label="Filter status jawaban"
          >
            {FORUM_STATUS_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Baris Pills Urutan (Sorting) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 hidden text-caption font-medium text-muted-foreground lg:inline">
              Urutkan:
            </span>
            {FORUM_SORT_OPTIONS.map((sort) => {
              const isActive = activeSort === sort.id;
              return (
                <button
                  key={sort.id}
                  type="button"
                  onClick={() => updateQuery({ sort: sort.id })}
                  className={cn(
                    "flex items-center gap-1 rounded-sm border px-2.5 py-1 text-caption font-medium transition-all",
                    isActive
                      ? "border-primary/40 bg-brand-50 font-semibold text-primary"
                      : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
                  )}
                >
                  {sort.id === "weekly_hits" ? (
                    <Flame className="size-3 text-warning" />
                  ) : null}
                  {sort.id === "terbaru" ? <Clock className="size-3" /> : null}
                  <span>{sort.label}</span>
                </button>
              );
            })}
          </div>

          {/* Reset Filter Button */}
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-caption text-muted-foreground hover:text-danger hover:underline"
            >
              Reset semua filter
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
