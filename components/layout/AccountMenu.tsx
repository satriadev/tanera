"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { accountNav } from "@/lib/config/nav";
import { createClient } from "@/lib/supabase/client";

function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AccountMenu({
  fullName,
  username,
  avatarUrl,
  isModerator = false,
}: {
  fullName: string;
  username: string | null;
  avatarUrl: string | null;
  /** Moderator mendapat tautan ke `/admin/laporan` (SPEC.md §4.5). */
  isModerator?: boolean;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/auth/masuk");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menu akun"
        className="rounded-full focus-visible:outline-none"
      >
        <Avatar className="size-8">
          {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
          <AvatarFallback className="bg-surface-brand text-caption text-surface-brand-foreground">
            {initials(fullName)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm">{fullName}</span>
          {username ? (
            <span className="block truncate text-caption text-muted-foreground">
              @{username}
            </span>
          ) : null}
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {accountNav.map(({ label, href }) => (
          <DropdownMenuItem key={href} asChild>
            <Link
              href={
                href === "/profil"
                  ? username
                    ? `/profil/${username}`
                    : "/pengaturan/profil"
                  : href
              }
            >
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        {isModerator ? (
          <DropdownMenuItem asChild>
            <Link href="/admin/laporan">Moderasi</Link>
          </DropdownMenuItem>
        ) : null}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            void handleSignOut();
          }}
          disabled={signingOut}
        >
          {signingOut ? "Keluar…" : "Keluar"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
