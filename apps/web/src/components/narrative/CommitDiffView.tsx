import { cn } from "@/lib/utils"

type CommitDiffViewProps = {
  diff: string
  filePath?: string
}

function diffLineClass(line: string) {
  if (line.startsWith("@@")) {
    return "bg-primary/10 text-primary"
  }
  if (line.startsWith("+++") || line.startsWith("---")) {
    return "text-muted-foreground"
  }
  if (line.startsWith("+")) {
    return "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
  }
  if (line.startsWith("-")) {
    return "bg-red-500/10 text-red-800 dark:text-red-300"
  }
  return "text-foreground/80"
}

export function CommitDiffView({ diff, filePath }: CommitDiffViewProps) {
  if (!diff.trim()) {
    return (
      <p className="px-3 py-4 text-sm text-muted-foreground">
        No textual diff available for this commit.
      </p>
    )
  }

  const lines = diff.split("\n")

  return (
    <div className="overflow-hidden rounded-md border bg-muted/20">
      {filePath ? (
        <div className="border-b bg-muted/40 px-3 py-1.5 font-mono text-xs text-muted-foreground">
          {filePath}
        </div>
      ) : null}
      <div className="max-h-80 overflow-auto">
        <pre className="m-0 p-0">
          {lines.map((line, index) => (
            <div
              key={`${index}-${line.slice(0, 12)}`}
              className={cn("px-3 font-mono text-xs leading-5 whitespace-pre-wrap", diffLineClass(line))}
            >
              {line || " "}
            </div>
          ))}
        </pre>
      </div>
    </div>
  )
}
