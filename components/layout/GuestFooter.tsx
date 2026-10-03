import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";

import { Logo } from "@/components/layout/Logo";
import { contactInfo } from "@/lib/content/landing";
import { guestFooterNav } from "@/lib/config/nav";
import { siteConfig } from "@/lib/config/site";

/**
 * Footer pengunjung.
 *
 * Kontak diambil dari `lib/content/landing.ts` supaya hanya ada satu tempat
 * yang perlu diubah ketika alamat atau nomor berganti.
 */
export function GuestFooter() {
  return (
    <footer id="kontak" className="border-t border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          {/* Identitas + kontak */}
          <div className="space-y-4">
            <Logo />
            <p className="max-w-xs text-sm text-muted-foreground">
              {siteConfig.description}
            </p>

            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{contactInfo.address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${contactInfo.email}`}
                  className="hover:text-foreground hover:underline"
                >
                  {contactInfo.email}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                <a
                  href={`tel:${contactInfo.phone.replace(/\s/g, "")}`}
                  className="hover:text-foreground hover:underline"
                >
                  {contactInfo.phone}
                </a>
              </li>
            </ul>
          </div>

          {/* Kolom tautan */}
          {guestFooterNav.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-label uppercase text-muted-foreground">
                {column.title}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 text-caption text-muted-foreground">
          <span>
            © {new Date().getFullYear()} {siteConfig.name}
          </span>
        </div>
      </div>
    </footer>
  );
}
