export const JOB_STATUSES = [
  "queued",
  "cloning",
  "parsing",
  "chunking",
  "synthesizing",
  "persisting",
  "complete",
  "failed",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export type JobRecord = {
  id: string;
  repo: string;
  filePath: string;
  userId: string | null;
  status: JobStatus;
  narrativeId: string | null;
  completedPhases: number;
  totalPhases: number;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type JobPayload = {
  jobId: string;
  repoUrl: string;
  filePath: string;
  userId?: string;
};

export type PipelineProgress = {
  status: JobStatus;
  completedPhases?: number;
  totalPhases?: number;
};
