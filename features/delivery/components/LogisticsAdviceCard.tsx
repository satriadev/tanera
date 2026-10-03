import { CircleCheck, CloudRain, Info, TriangleAlert } from "lucide-react";

import { AiNotice } from "@/components/shared/AiNotice";
import { Badge } from "@/components/ui/Badge";
import { WEATHER_SEVERITY_LABELS } from "@/lib/copy";

import type { LogisticsAdviceView } from "../types";

/**
 * Saran Logistik AI — LOG-05, LOG-06, SPEC.md §10.4.
 *
 * Maksimum tiga butir, masing-masing tindakan + alasannya. Selalu
 * menyertakan baris sumber dan waktu data cuaca, atau `Saran umum tanpa data
 * cuaca terkini` bila cuaca tidak tersedia. Dibungkus `AiNotice` tanpa
 * pengecualian.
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
  const SeverityIcon = advice.hasWeather ? severity.icon : Info;

  return (
    <AiNotice feature="logisticsAdvice" source={advice.source} className={className}>
      <Badge tone={advice.hasWeather ? severity.tone : "default"}>
        <SeverityIcon aria-hidden="true" />
        {advice.hasWeather ? WEATHER_SEVERITY_LABELS[advice.severity] : "Saran umum"}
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
    </AiNotice>
  );
}
