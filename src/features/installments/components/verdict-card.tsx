import { Children, type ReactNode } from "react";
import { Hint } from "@/components/hint";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** A resposta da simulação em uma frase, com os números que a sustentam embaixo. */
export function VerdictCard({
  title,
  text,
  children,
}: {
  title: ReactNode;
  text: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="gap-0 overflow-hidden border-primary/30 py-0">
      <div className="flex flex-col gap-1 border-l-4 border-primary bg-primary/5 px-5 py-4">
        <span className="text-lg font-semibold tracking-tight">{title}</span>
        <span className="text-sm text-muted-foreground">{text}</span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] border-t">
        {Children.toArray(children).map((child, index) => (
          <div key={index} className="border-l px-5 py-3 first:border-l-0">
            {child}
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Um número com rótulo e, se houver, uma linha que diz de onde ele vem. */
export function Metric({
  label,
  hint,
  value,
  detail,
  tone,
}: {
  label: string;
  hint?: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "gain" | "loss";
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">
        {hint ? <Hint hint={hint}>{label}</Hint> : label}
      </span>
      <span
        className={cn(
          "text-base font-semibold tabular-nums",
          tone === "gain" && "text-primary",
          tone === "loss" && "text-destructive",
        )}
      >
        {value ?? "—"}
      </span>
      {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
    </div>
  );
}
