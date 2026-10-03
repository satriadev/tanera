import Link from "next/link";
import { MapPin } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { TrustScore } from "@/components/shared/TrustScore";
import { cn } from "@/lib/utils";
import type { UserSummary } from "@/types/domain";

/** Inisial dari nama, maksimum dua huruf. */
function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Avatar + nama + Trust Score. Dipakai di kartu listing, baris forum, dan
 * header ruang obrolan.
 *
 * Label area ditampilkan, bukan alamat — alamat presisi baru terbuka setelah
 * kesepakatan terkunci (SPEC.md §9.9).
 */
export function UserChip({
  user,
  size = "default",
  showArea = false,
  linkToProfile = true,
  className,
}: {
  user: Pick<UserSummary, "username" | "fullName" | "avatarUrl" | "trustScore"> &
    Partial<Pick<UserSummary, "areaLabel">>;
  size?: "sm" | "default";
  showArea?: boolean;
  linkToProfile?: boolean;
  className?: string;
}) {
  const avatarSize = size === "sm" ? "size-6" : "size-8";

  const content = (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Avatar className={avatarSize}>
        {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" /> : null}
        <AvatarFallback className="bg-surface-brand text-caption text-surface-brand-foreground">
          {initials(user.fullName)}
        </AvatarFallback>
      </Avatar>

      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm">{user.fullName}</span>
          <TrustScore score={user.trustScore} />
        </span>
        {showArea && user.areaLabel ? (
          <span className="flex items-center gap-1 text-caption text-muted-foreground">
            <MapPin className="size-3" aria-hidden="true" />
            {user.areaLabel}
          </span>
        ) : null}
      </span>
    </span>
  );

  if (!linkToProfile) return content;

  return (
    <Link
      href={`/profil/${user.username}`}
      className="rounded-md hover:underline focus-visible:outline-none"
    >
      {content}
    </Link>
  );
}
