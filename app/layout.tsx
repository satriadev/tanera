import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";

import { siteConfig } from "@/lib/config/site";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  display: "swap",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.name,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  // Logo resmi di public/assets — satu sumber untuk tab peramban dan ikon
  // layar utama. app/favicon.ico bawaan create-next-app sudah dihapus.
  icons: {
    icon: [
      { url: "/assets/logo.ico", sizes: "any" },
      { url: "/assets/logo.png", type: "image/png", sizes: "160x160" },
    ],
    apple: { url: "/assets/logo.png", sizes: "160x160" },
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F9FBFA" },
    { media: "(prefers-color-scheme: dark)", color: "#0E201A" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className={`${montserrat.variable} font-sans text-body antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="light" forcedTheme="light">
          {children}
          {/* Maksimum satu toast sekaligus — SPEC.md §7.6 */}
          <Toaster position="top-center" visibleToasts={1} closeButton />
        </ThemeProvider>
      </body>
    </html>
  );
}
