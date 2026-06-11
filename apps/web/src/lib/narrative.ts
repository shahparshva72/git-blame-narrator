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

export class NarrativeApiError extends ApiError {
  readonly action: string | undefined

  constructor(status: number, message: string, action?: string) {
    super(status, message)
    this.name = "NarrativeApiError"
    this.action = action
  }
}

export async function createNarrative(input: CreateNarrativeRequest): Promise<FileNarrative> {
  try {
    return await apiFetch<FileNarrative>("/api/narratives", {
      method: "POST",
      json: input,
    })
  } catch (error) {
    if (error instanceof ApiError) {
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
    throw error
  }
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
