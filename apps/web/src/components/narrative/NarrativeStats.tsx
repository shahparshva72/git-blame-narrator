import { CalendarDays, GitCommitHorizontal, Users } from "lucide-react"
import type { FileNarrative } from "@/lib/narrative"

type NarrativeStatsProps = {
  narrative: FileNarrative
  formattedDate: string
}

export function NarrativeStats({ narrative, formattedDate }: NarrativeStatsProps) {
  const items = [
    { icon: CalendarDays, label: `Generated ${formattedDate}` },
    { icon: GitCommitHorizontal, label: `${narrative.totalCommits} commits` },
    { icon: Users, label: `${narrative.totalAuthors} authors` },
    { icon: GitCommitHorizontal, label: `${narrative.phases.length} phases` },
  ]

  return (
    <div className="flex flex-wrap gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground"
        >
          <item.icon className="size-3.5 shrink-0 text-primary" />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  )
}
