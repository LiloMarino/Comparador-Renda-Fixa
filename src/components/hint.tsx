import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type HintProps = { hint: string; children: ReactNode };

/** O rótulo com um ícone que explica, ao passar o mouse ou tocar, de onde vem o número. */
export function Hint({ hint, children }: HintProps) {
  return (
    <span className="inline-flex items-center gap-1">
      {children}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="text-muted-foreground/70 hover:text-foreground inline-flex rounded-full"
            aria-label="Como é calculado"
          >
            <Info className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-pretty">{hint}</TooltipContent>
      </Tooltip>
    </span>
  );
}
