"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/Button";

/** Mencetak / menyimpan dokumen sebagai PDF lewat dialog cetak peramban. */
export function PrintButton() {
  return (
    <Button variant="ghost" onClick={() => window.print()} className="print:hidden">
      <Printer aria-hidden="true" />
      Cetak Dokumen
    </Button>
  );
}
