import type { FileCommit } from "../Git/gitTypes";

export type CommitPhase = {
  id: string;
  title: string;
  commits: FileCommit[];
  startDate: Date;
  endDate: Date;
  turningPoint: boolean;
  keyChanges: string[];
};
