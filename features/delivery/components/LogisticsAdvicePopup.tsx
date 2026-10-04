"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";

import { markAdviceShown } from "../server/actions";
import type { LogisticsAdviceView } from "../types";
import { LogisticsAdviceCard } from "./LogisticsAdviceCard";

/**
 * Pop-up Saran Logistik — LOG-05: tampil SEKALI saat pesanan masuk tahap
 * Diproses, lalu tetap dapat dibuka di halaman (kartu `LogisticsAdviceCard`).
 *
 * "Sekali" dicatat di server (`shown_at`), bukan di `localStorage`, supaya
 * tidak muncul lagi di perangkat lain.
 */
export function LogisticsAdvicePopup({ advice }: { advice: LogisticsAdviceView }) {
  const [open, setOpen] = useState(!advice.shown);

  function close(next: boolean) {
    setOpen(next);
    if (!next) void markAdviceShown({ adviceId: advice.id });
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sebelum mengemas pesanan</DialogTitle>
          <DialogDescription>
            {advice.hasWeather
              ? "Saran ini disusun dari jenis barang dan prakiraan cuaca di jalur pengantaran."
              : "Saran ini disusun dari jenis barang yang diantar."}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <LogisticsAdviceCard advice={advice} />
        </DialogBody>
        <DialogFooter>
          <Button onClick={() => close(false)}>Mengerti</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
