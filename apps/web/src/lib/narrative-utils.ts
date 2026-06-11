import type { FileNarrative, NarrativeCommit, NarrativePhase } from "@/lib/narrative"

export function formatNarrativeDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

export function formatRelativeTime(value: string) {
  const date = new Date(value)
  const diffMs = date.getTime() - Date.now()
  const diffMinutes = Math.round(diffMs / (60 * 1000))
  const absMinutes = Math.abs(diffMinutes)

  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" })

  if (absMinutes < 60) {
    return formatter.format(diffMinutes, "minute")
  }

  const diffHours = Math.round(diffMinutes / 60)
  if (Math.abs(diffHours) < 24) {
    return formatter.format(diffHours, "hour")
  }

  const diffDays = Math.round(diffHours / 24)
  if (Math.abs(diffDays) < 30) {
    return formatter.format(diffDays, "day")
  }

  return formatNarrativeDate(value)
}

export function formatNarrativeMonth(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
  })
}

export function githubCommitUrl(repo: string, hash: string) {
  return `https://github.com/${repo}/commit/${hash}`
}

export function githubFileUrl(repo: string, filePath: string) {
  return `https://github.com/${repo}/blob/HEAD/${filePath}`
}

export function collectCommits(phases: NarrativePhase[]): NarrativeCommit[] {
  return phases.flatMap((phase) => phase.commits)
}

const AUTHOR_COLORS = [
  "hsl(264 70% 50%)",
  "hsl(200 70% 45%)",
  "hsl(150 55% 40%)",
  "hsl(35 85% 50%)",
  "hsl(340 65% 50%)",
]

export type AuthorChartRow = Record<string, string | number> & { period: string }

export function buildAuthorActivityChart(narrative: FileNarrative) {
  const commits = collectCommits(narrative.phases)
  const authorTotals = new Map<string, { name: string; count: number }>()

  for (const commit of commits) {
    const existing = authorTotals.get(commit.author.email)
    if (existing) {
      existing.count += 1
      continue
    }
    authorTotals.set(commit.author.email, { name: commit.author.name, count: 1 })
  }

  const rankedAuthors = [...authorTotals.entries()].sort(
    (left, right) => right[1].count - left[1].count,
  )

  const topAuthors = rankedAuthors.slice(0, 5)
  const topEmails = new Set(topAuthors.map(([email]) => email))

  const authorKeys = topAuthors.map((_, index) => `author_${index}`)
  if (rankedAuthors.length > 5) {
    authorKeys.push("other")
  }

  const emailToKey = new Map<string, string>()
  topAuthors.forEach(([email], index) => {
    emailToKey.set(email, `author_${index}`)
  })

  const periodMap = new Map<string, AuthorChartRow>()

  for (const commit of commits) {
    const date = new Date(commit.date)
    const periodKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
    const periodLabel = formatNarrativeMonth(commit.date)
    const authorKey = topEmails.has(commit.author.email)
      ? emailToKey.get(commit.author.email)!
      : "other"

    const row = periodMap.get(periodKey) ?? { period: periodLabel, sortKey: periodKey }
    row[authorKey] = (Number(row[authorKey] ?? 0) + 1) as number
    periodMap.set(periodKey, row)
  }

  const chartData = [...periodMap.values()].sort((left, right) =>
    String(left.sortKey).localeCompare(String(right.sortKey)),
  )

  const chartConfig: Record<string, { label: string; color: string }> = {}
  topAuthors.forEach(([, author], index) => {
    const key = `author_${index}`
    chartConfig[key] = {
      label: author.name,
      color: AUTHOR_COLORS[index % AUTHOR_COLORS.length]!,
    }
  })
  if (rankedAuthors.length > 5) {
    chartConfig.other = { label: "Other", color: "hsl(220 10% 60%)" }
  }

  return { chartData, chartConfig, authorKeys }
}
