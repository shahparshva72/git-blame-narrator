export type NarrativeAuthor = {
  name: string;
  email: string;
};

export type NarrativeCommit = {
  hash: string;
  shortHash: string;
  author: NarrativeAuthor;
  date: Date;
  message: string;
};

export type NarrativePhase = {
  id: string;
  title: string;
  summary: string;
  startDate: Date;
  endDate: Date;
  turningPoint: boolean;
  keyChanges: string[];
  commits: NarrativeCommit[];
};

export type AuthorInfluence = {
  author: NarrativeAuthor;
  commits: number;
  linesAdded: number;
  linesRemoved: number;
  firstCommit: Date;
  lastCommit: Date;
  impactScore: number;
  keyContributions: string[];
};

export type FileNarrative = {
  id: string;
  repo: string;
  filePath: string;
  isPrivate: boolean;
  generatedAt: Date;
  totalCommits: number;
  totalAuthors: number;
  phases: NarrativePhase[];
  keyShapers: AuthorInfluence[];
  turningPoints: NarrativePhase[];
  fullStory: string;
};

export type CommitDiff = {
  hash: string;
  filePath: string;
  diff: string;
};

export type NarrativeSummary = {
  id: string;
  repo: string;
  filePath: string;
  isPrivate: boolean;
  generatedAt: Date;
  totalCommits: number;
  totalAuthors: number;
};

export type GenerateResult =
  | { kind: "sync"; narrative: FileNarrative }
  | { kind: "async"; jobId: string };
