import { apiFetch, ApiError } from "@/lib/api"

export type NarrativeAuthor = {
  name: string
  email: string
}

export type NarrativeCommit = {
  hash: string
  shortHash: string
  author: NarrativeAuthor
  date: string
  message: string
}

export type NarrativePhase = {
  id: string
  title: string
  summary: string
  startDate: string
  endDate: string
  turningPoint: boolean
  keyChanges: string[]
  commits: NarrativeCommit[]
}

export type AuthorInfluence = {
  author: NarrativeAuthor
  commits: number
  linesAdded: number
  linesRemoved: number
  firstCommit: string
  lastCommit: string
  impactScore: number
  keyContributions: string[]
}

export type NarrativeSummary = {
  id: string
  repo: string
  filePath: string
  isPrivate: boolean
  generatedAt: string
  totalCommits: number
  totalAuthors: number
}

export type NarrativeListResponse = {
  narratives: NarrativeSummary[]
}

export type FileNarrative = {
  id: string
  repo: string
  filePath: string
  isPrivate: boolean
  generatedAt: string
  totalCommits: number
  totalAuthors: number
  phases: NarrativePhase[]
  keyShapers: AuthorInfluence[]
  turningPoints: NarrativePhase[]
  fullStory: string
}

export type CreateNarrativeRequest = {
  repoUrl: string
  filePath: string
}

export type CreateNarrativeResponse =
  | { async: false; narrative: FileNarrative }
  | { async: true; jobId: string }

export type JobStatus = {
  id: string
  status: string
  completedPhases: number
  totalPhases: number
  narrativeId?: string
  errorMessage?: string
}

export class NarrativeApiError extends ApiError {
  readonly action: string | undefined

  constructor(status: number, message: string, action?: string) {
    super(status, message)
    this.name = "NarrativeApiError"
    this.action = action
  }
}

const JOB_STATUS_LABELS: Record<string, string> = {
  queued: "Queued…",
  cloning: "Cloning repository…",
  parsing: "Parsing git history…",
  chunking: "Chunking commits into phases…",
  synthesizing: "Synthesizing narrative…",
  persisting: "Saving narrative…",
  complete: "Complete",
  failed: "Failed",
}

export function jobStatusLabel(status: string) {
  return JOB_STATUS_LABELS[status] ?? "Working…"
}

async function parseApiError(error: ApiError): Promise<never> {
  let action: string | undefined
  try {
    const parsed = JSON.parse(error.message) as { action?: string; message?: string }
    action = parsed.action
    throw new NarrativeApiError(error.status, parsed.message ?? error.message, action)
  } catch (parseError) {
    if (parseError instanceof NarrativeApiError) {
      throw parseError
    }
    throw new NarrativeApiError(error.status, error.message, action)
  }
}

export async function createNarrative(input: CreateNarrativeRequest): Promise<CreateNarrativeResponse> {
  try {
    return await apiFetch<CreateNarrativeResponse>("/api/narratives", {
      method: "POST",
      json: input,
    })
  } catch (error) {
    if (error instanceof ApiError) {
      await parseApiError(error)
    }
    throw error
  }
}

export async function getJobStatus(jobId: string): Promise<JobStatus> {
  return apiFetch<JobStatus>(`/api/jobs/${encodeURIComponent(jobId)}`)
}

export async function pollJobUntilComplete(
  jobId: string,
  onUpdate?: (job: JobStatus) => void,
): Promise<string> {
  const poll = async (): Promise<string> => {
    const job = await getJobStatus(jobId)
    onUpdate?.(job)

    if (job.status === "failed") {
      throw new Error(job.errorMessage ?? "Narrative generation failed.")
    }

    if (job.status === "complete" && job.narrativeId) {
      return job.narrativeId
    }

    await new Promise((resolve) => setTimeout(resolve, 2000))
    return poll()
  }

  return poll()
}

export async function getNarrative(id: string): Promise<FileNarrative> {
  return apiFetch<FileNarrative>(`/api/narratives/${id}`)
}

export async function listNarratives(): Promise<NarrativeSummary[]> {
  const response = await apiFetch<NarrativeListResponse>("/api/narratives")
  return response.narratives
}

export type CommitDiff = {
  hash: string
  filePath: string
  diff: string
}

export async function getCommitDiff(narrativeId: string, commitHash: string): Promise<CommitDiff> {
  return apiFetch<CommitDiff>(
    `/api/narratives/${encodeURIComponent(narrativeId)}/commits/${encodeURIComponent(commitHash)}/diff`,
  )
}

export async function downloadNarrativeMarkdown(narrativeId: string, filePath: string) {
  const response = await fetch(`/api/narratives/${encodeURIComponent(narrativeId)}/export.md`, {
    credentials: "include",
  })

  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText)
    throw new ApiError(response.status, message || `Export failed (${response.status})`)
  }

  const markdown = await response.text()
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = `${filePath.split("/").pop() ?? "narrative"}-story.md`
  anchor.click()
  URL.revokeObjectURL(url)
}

export async function fetchNarrativeMarkdown(narrativeId: string) {
  const response = await fetch(`/api/narratives/${encodeURIComponent(narrativeId)}/export.md`, {
    credentials: "include",
  })

  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText)
    throw new ApiError(response.status, message || `Export failed (${response.status})`)
  }

  return response.text()
}
