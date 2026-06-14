import type { AuthorInfluence } from "@/lib/narrative"
import { Progress } from "@/components/ui/progress"

type AuthorInfluenceCardProps = {
  shaper: AuthorInfluence
  maxImpactScore: number
}

export function AuthorInfluenceCard({ shaper, maxImpactScore }: AuthorInfluenceCardProps) {
  const impactPercent = maxImpactScore > 0 ? (shaper.impactScore / maxImpactScore) * 100 : 0

  return (
    <div className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/25">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-medium">{shaper.author.name}</p>
          <p className="font-mono text-sm text-muted-foreground">{shaper.author.email}</p>
        </div>
        <div className="font-mono text-sm text-muted-foreground">
          {shaper.commits} commits · +{shaper.linesAdded} / -{shaper.linesRemoved}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Impact score</span>
          <span className="font-mono font-medium text-foreground">{shaper.impactScore}</span>
        </div>
        <Progress value={impactPercent} />
      </div>

      {shaper.keyContributions.length > 0 ? (
        <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
          {shaper.keyContributions.slice(0, 3).map((contribution) => (
            <li key={contribution} className="truncate">
              • {contribution}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
