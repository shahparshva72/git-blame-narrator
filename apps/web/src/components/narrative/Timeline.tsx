import { TimelineSegment } from "@/components/narrative/TimelineSegment"
import type { NarrativePhase } from "@/lib/narrative"

type TimelineProps = {
  phases: NarrativePhase[]
  repo: string
  narrativeId: string
}

export function Timeline({ phases, repo, narrativeId }: TimelineProps) {
  if (phases.length === 0) {
    return <p className="text-sm text-muted-foreground">No timeline phases available.</p>
  }

  const firstTurningPointId = phases.find((phase) => phase.turningPoint)?.id

  return (
    <div className="space-y-4" role="list" aria-label="File history timeline">
      {phases.map((phase, index) => (
        <div key={phase.id} role="listitem">
          <TimelineSegment
            defaultOpen={phase.id === firstTurningPointId}
            isLast={index === phases.length - 1}
            narrativeId={narrativeId}
            phase={phase}
            repo={repo}
          />
        </div>
      ))}
    </div>
  )
}
