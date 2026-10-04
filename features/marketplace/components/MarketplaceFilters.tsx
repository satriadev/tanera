"use client";

import * as React from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { SlidersHorizontal, RotateCcw, Search, MapPin } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Slider } from "@/components/ui/Slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from "@/components/ui/Sheet";
import { DEFAULT_SEARCH_RADIUS_KM, MAX_SEARCH_RADIUS_KM } from "@/lib/config/constants";
import type { MarketplaceSearchParams, MarketplaceSort } from "../types";

export function MarketplaceFilters({
  currentParams,
  categories,
}: {
  currentParams: MarketplaceSearchParams;
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Local state for interactive filtering inside sheet/bar
  const [searchInput, setSearchInput] = React.useState(currentParams.query ?? "");
  const [radiusValue, setRadiusValue] = React.useState(currentParams.radiusKm);
  const [isSheetOpen, setIsSheetOpen] = React.useState(false);

  // Sync search input & radius if params change from outside (React recommended pattern)
  const [prevQuery, setPrevQuery] = React.useState(currentParams.query);
  if (currentParams.query !== prevQuery) {
    setPrevQuery(currentParams.query);
    setSearchInput(currentParams.query ?? "");
  }

  const [prevRadius, setPrevRadius] = React.useState(currentParams.radiusKm);
  if (currentParams.radiusKm !== prevRadius) {
    setPrevRadius(currentParams.radiusKm);
    setRadiusValue(currentParams.radiusKm);
  }

  function updateQuery(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());

    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "" || value === undefined) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }

    // Reset pagination to page 1 on filter changes
    if (!updates.page) {
      params.delete("page");
    }

    router.push(`${pathname}?${params.toString()}`);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateQuery({ q: searchInput.trim() || null });
  }

  function handleRadiusCommit(newRadius: number[]) {
    const val = newRadius[0] ?? DEFAULT_SEARCH_RADIUS_KM;
    setRadiusValue(val);
    updateQuery({ radius: val === DEFAULT_SEARCH_RADIUS_KM ? null : String(val) });
  }

  function handleReset() {
    setSearchInput("");
    setRadiusValue(DEFAULT_SEARCH_RADIUS_KM);
    setIsSheetOpen(false);
    router.push(pathname);
  }

  const activeFiltersCount =
    (currentParams.query ? 1 : 0) +
    (currentParams.tradeMode && currentParams.tradeMode !== "all" ? 1 : 0) +
    (currentParams.categoryId ? 1 : 0) +
    (currentParams.radiusKm !== DEFAULT_SEARCH_RADIUS_KM ? 1 : 0) +
    (currentParams.minPrice ? 1 : 0) +
    (currentParams.maxPrice ? 1 : 0) +
    (currentParams.sort !== "nearest" ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Search Input Bar & Mobile Filter Trigger */}
      <div className="flex items-center gap-2">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Input
            type="search"
            placeholder="Cari panen cabai, bayam, tomat..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pr-10"
            aria-label="Pencarian panen"
          />
          <button
            type="submit"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
            aria-label="Kirim pencarian"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>
        </form>

        {/* Mobile Filter Sheet Trigger (< 768px) */}
        <div className="md:hidden">
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetTrigger asChild>
              <Button
                variant={activeFiltersCount > 0 ? "primary" : "secondary"}
                size="sm"
                className="gap-1.5"
                aria-label="Buka filter pencarian"
              >
                <SlidersHorizontal className="size-4" aria-hidden="true" />
                <span>Filter</span>
                {activeFiltersCount > 0 && (
                  <span className="ml-1 inline-flex size-5 items-center justify-center rounded-full bg-primary-foreground text-caption font-bold text-primary">
                    {activeFiltersCount}
                  </span>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex flex-col overflow-y-auto">
              <SheetHeader>
                <SheetTitle>Filter Jelajah</SheetTitle>
              </SheetHeader>

              <div className="mt-4 space-y-6">
                {/* Tipe Transaksi */}
                <div className="space-y-2">
                  <label className="text-label text-muted-foreground">
                    TIPE TRANSAKSI
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "all", label: "Semua" },
                      { id: "sell", label: "Dijual" },
                      { id: "barter", label: "Barter" },
                    ].map((mode) => {
                      const isSelected = (currentParams.tradeMode || "all") === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() =>
                            updateQuery({
                              mode: mode.id === "all" ? null : mode.id,
                            })
                          }
                          className={`rounded-md border py-2 text-center text-sm font-medium transition-colors ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-surface text-foreground hover:border-border-strong"
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Kategori */}
                <div className="space-y-2">
                  <label className="text-label text-muted-foreground">KATEGORI</label>
                  <Select
                    value={currentParams.categoryId ?? "all"}
                    onValueChange={(val) =>
                      updateQuery({ category: val === "all" ? null : val })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Pilih Kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Kategori</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Radius Jelajah */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-label text-muted-foreground">
                      RADIUS JELAJAH
                    </label>
                    <span className="text-caption font-semibold text-primary">
                      {radiusValue} km
                    </span>
                  </div>
                  <Slider
                    min={1}
                    max={MAX_SEARCH_RADIUS_KM}
                    step={1}
                    value={[radiusValue]}
                    onValueChange={(vals) =>
                      setRadiusValue(vals[0] ?? DEFAULT_SEARCH_RADIUS_KM)
                    }
                    onValueCommit={handleRadiusCommit}
                    aria-label="Pilih radius jelajah"
                  />
                  <div className="flex justify-between text-caption text-muted-foreground">
                    <span>1 km</span>
                    <span>10 km</span>
                    <span>25 km (Maks)</span>
                  </div>
                </div>

                {/* Urutkan */}
                <div className="space-y-2">
                  <label className="text-label text-muted-foreground">URUTKAN</label>
                  <Select
                    value={currentParams.sort}
                    onValueChange={(val) => updateQuery({ sort: val as MarketplaceSort })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Urutkan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nearest">Terdekat</SelectItem>
                      <SelectItem value="cheapest">Termurah</SelectItem>
                      <SelectItem value="newest">Terbaru</SelectItem>
                      <SelectItem value="trust">Reputasi Tertinggi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <SheetFooter className="mt-8 flex flex-col gap-2">
                <Button
                  variant="primary"
                  onClick={() => setIsSheetOpen(false)}
                  className="w-full"
                >
                  Terapkan Filter
                </Button>
                {activeFiltersCount > 0 && (
                  <Button
                    variant="ghost"
                    onClick={handleReset}
                    className="w-full text-danger hover:bg-danger-soft hover:text-danger"
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    Reset Semua Filter
                  </Button>
                )}
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Desktop Horizontal Filter Bar (≥ 768px) */}
      <div className="hidden items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3 md:flex">
        <div className="flex flex-wrap items-center gap-3">
          {/* Tipe Transaksi Pills */}
          <div className="inline-flex rounded-md border border-border bg-surface-muted p-0.5">
            {[
              { id: "all", label: "Semua" },
              { id: "sell", label: "Dijual" },
              { id: "barter", label: "Barter" },
            ].map((mode) => {
              const isSelected = (currentParams.tradeMode || "all") === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() =>
                    updateQuery({ mode: mode.id === "all" ? null : mode.id })
                  }
                  className={`rounded-sm px-3 py-1.5 text-caption font-medium transition-colors ${
                    isSelected
                      ? "shadow-xs bg-surface font-semibold text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          {/* Kategori Select */}
          <Select
            value={currentParams.categoryId ?? "all"}
            onValueChange={(val) => updateQuery({ category: val === "all" ? null : val })}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kategori</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Radius Quick Selector */}
          <div className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm">
            <MapPin className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="text-caption text-muted-foreground">Radius:</span>
            <span className="text-body-strong text-primary">
              {currentParams.radiusKm} km
            </span>
            <div className="ml-2 w-20">
              <Slider
                min={1}
                max={MAX_SEARCH_RADIUS_KM}
                step={1}
                value={[radiusValue]}
                onValueChange={(vals) =>
                  setRadiusValue(vals[0] ?? DEFAULT_SEARCH_RADIUS_KM)
                }
                onValueCommit={handleRadiusCommit}
                aria-label="Pilih radius jelajah desktop"
              />
            </div>
          </div>
        </div>

        {/* Right side: Sorting & Reset */}
        <div className="flex items-center gap-2">
          <Select
            value={currentParams.sort}
            onValueChange={(val) => updateQuery({ sort: val as MarketplaceSort })}
          >
            <SelectTrigger className="w-[170px]">
              <SelectValue placeholder="Urutkan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="nearest">Terdekat</SelectItem>
              <SelectItem value="cheapest">Termurah</SelectItem>
              <SelectItem value="newest">Terbaru</SelectItem>
              <SelectItem value="trust">Reputasi Tertinggi</SelectItem>
            </SelectContent>
          </Select>

          {activeFiltersCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="text-caption text-muted-foreground hover:text-danger"
              title="Reset filter"
              aria-label="Reset semua filter"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
