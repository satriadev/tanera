import { UserX } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { RelativeTime } from "@/components/shared/RelativeTime";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

import type { BlockedUser } from "../server/queries";
import { BlockUserButton } from "./BlockUserButton";

/** AUTH-10 — daftar pengguna yang Anda blokir, di `/pengaturan/keamanan`. */
export function BlockedUsersList({ users }: { users: BlockedUser[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pengguna yang Diblokir</CardTitle>
        <CardDescription>
          Pengguna di bawah ini tidak dapat mengirim pesan atau bertransaksi dengan Anda.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {users.length === 0 ? (
          <EmptyState
            icon={UserX}
            title="Belum ada pengguna yang diblokir"
            description="Anda dapat memblokir pengguna dari halaman profilnya."
          />
        ) : (
          <ul className="divide-y divide-border">
            {users.map((user) => (
              <li key={user.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-body-strong">{user.fullName}</p>
                  <p className="text-sm text-muted-foreground">
                    {user.username ? `@${user.username} · ` : ""}diblokir{" "}
                    <RelativeTime value={user.blockedAt} />
                  </p>
                </div>
                <BlockUserButton userId={user.id} displayName={user.fullName} blocked />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
