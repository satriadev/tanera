import { CircleCheck, CloudRain, Info, TriangleAlert } from "lucide-react";

import { AiNotice } from "@/components/shared/AiNotice";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { WEATHER_SEVERITY_LABELS } from "@/lib/copy";

import type { LogisticsAdviceView } from "../types";

/**
 * Saran Logistik AI — LOG-05, LOG-06, SPEC.md §10.4.
 *
 * Maksimum tiga butir, masing-masing tindakan + alasannya. Selalu
 * menyertakan baris sumber dan waktu data cuaca, atau `Saran umum tanpa data
 * cuaca terkini` bila cuaca tidak tersedia. Keluaran AI dibungkus
 * `AiNotice` tanpa pengecualian; saran umum pengganti saat AI gagal
 * (SPEC.md §9.10) BUKAN keluaran AI, jadi tampil sebagai kartu biasa.
 */

const SEVERITY = {
  none: { tone: "success", icon: CircleCheck },
  caution: { tone: "warning", icon: CloudRain },
  high: { tone: "warning", icon: TriangleAlert },
} as const;

export function LogisticsAdviceCard({
  advice,
  className,
}: {
  advice: LogisticsAdviceView;
  className?: string;
}) {
  const severity = SEVERITY[advice.severity];
  // Tingkat cuaca hanya bermakna bila AI benar-benar menilai prakiraan.
  // Saran umum pengganti (AI gagal) ber-`severity='none'` tanpa penilaian —
  // jangan ditampilkan sebagai "Cuaca aman".
  const assessed = advice.hasWeather && advice.fromAi;
  const SeverityIcon = assessed ? severity.icon : Info;

  const content = (
    <>
      <Badge tone={assessed ? severity.tone : "default"}>
        <SeverityIcon aria-hidden="true" />
        {assessed ? WEATHER_SEVERITY_LABELS[advice.severity] : "Saran umum"}
      </Badge>

      <p>{advice.summary}</p>

      {advice.tips.length > 0 ? (
        <ol className="space-y-3">
          {advice.tips.map((tip, index) => (
            <li key={tip.action} className="flex gap-3">
              <span className="text-numeric flex size-6 shrink-0 items-center justify-center rounded-full border border-info/30 bg-surface text-sm">
                {index + 1}
              </span>
              <span>
                <span className="block text-body-strong">{tip.action}</span>
                {tip.reason ? (
                  <span className="block text-sm text-muted-foreground">
                    {tip.reason}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );

  if (!advice.fromAi) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Saran pengemasan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {content}
          <p className="text-caption text-muted-foreground">{advice.source}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <AiNotice feature="logisticsAdvice" source={advice.source} className={className}>
      {content}
    </AiNotice>
  );
}
