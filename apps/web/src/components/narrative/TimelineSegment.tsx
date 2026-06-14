import { ChevronDown, Sparkles } from "lucide-react"
import { CommitList } from "@/components/narrative/CommitList"
import { MarkdownContent } from "@/components/narrative/MarkdownContent"
import { Badge } from "@/components/ui/badge"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { formatNarrativeDate } from "@/lib/narrative-utils"
import type { NarrativePhase } from "@/lib/narrative"
import { cn } from "@/lib/utils"

type TimelineSegmentProps = {
  phase: NarrativePhase
  repo: string
  narrativeId: string
  isLast: boolean
  defaultOpen?: boolean
}

export function TimelineSegment({
  phase,
  repo,
  narrativeId,
  isLast,
  defaultOpen = false,
}: TimelineSegmentProps) {
  return (
    <Collapsible className="group relative pl-8" defaultOpen={defaultOpen}>
      <span
        aria-hidden
        className={cn(
          "absolute top-3 left-[11px] w-px bg-border",
          isLast ? "h-3" : "bottom-0",
        )}
      />
      <span
        aria-hidden
        className={cn(
          "absolute top-2 left-1.5 size-3 rounded-full border-2 bg-card",
          phase.turningPoint
            ? "border-primary bg-primary/20 shadow-[0_0_8px_2px] shadow-primary/20"
            : "border-muted-foreground/40",
        )}
      />

      <CollapsibleTrigger
        className="flex w-full items-start justify-between gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-serif font-semibold tracking-tight">{phase.title}</h3>
            {phase.turningPoint ? (
              <Badge className="gap-1" variant="default">
                <Sparkles className="size-3" />
                Turning point
              </Badge>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            {formatNarrativeDate(phase.startDate)} – {formatNarrativeDate(phase.endDate)} ·{" "}
            {phase.commits.length} commits
          </p>
        </div>
        <ChevronDown className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>

      <CollapsibleContent className="mt-3 space-y-4 rounded-xl border border-dashed border-border/80 bg-muted/20 p-4">
        <MarkdownContent className="prose-sm" content={phase.summary} />

        {phase.keyChanges.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {phase.keyChanges.map((change) => (
              <Badge key={change} variant="accent">
                {change}
              </Badge>
            ))}
          </div>
        ) : null}

        <div className="space-y-2">
          <p className="text-xs font-medium tracking-[0.1em] text-muted-foreground uppercase">
            Commits · click to preview diff
          </p>
          <CommitList commits={phase.commits} narrativeId={narrativeId} repo={repo} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
