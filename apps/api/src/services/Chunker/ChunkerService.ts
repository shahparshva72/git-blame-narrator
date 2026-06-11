import { Context, Effect, Layer } from "effect";
import type { FileCommit } from "../Git/gitTypes";
import type { CommitPhase } from "./chunkTypes";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const TURNING_POINT_KEYWORDS = [
  "rewrite",
  "refactor",
  "migrate",
  "migration",
  "v2",
  "deprecate",
  "breaking",
  "revert",
  "fix critical",
];

const isTurningPointCommit = (commit: FileCommit) => {
  const message = `${commit.subject} ${commit.body}`.toLowerCase();
  const keywordHit = TURNING_POINT_KEYWORDS.some((keyword) => message.includes(keyword));
  const largeDiff = commit.insertions + commit.deletions > 200;
  return keywordHit || largeDiff;
};

const phaseTitleFor = (commits: FileCommit[]) => {
  const first = commits[0];
  const last = commits[commits.length - 1];
  if (!first || !last) {
    return "Unknown phase";
  }

  if (commits.length === 1) {
    return first.subject;
  }

  const year = first.date.getUTCFullYear();
  if (first.date.getUTCFullYear() !== last.date.getUTCFullYear()) {
    return `${year}–${last.date.getUTCFullYear()} evolution`;
  }

  return `${year}: ${first.subject}`;
};

const keyChangesFor = (commits: FileCommit[]) => {
  const changes = commits
    .filter((commit) => isTurningPointCommit(commit))
    .slice(0, 5)
    .map((commit) => commit.subject);

  if (changes.length > 0) {
    return changes;
  }

  return commits.slice(0, 3).map((commit) => commit.subject);
};

const shouldStartNewPhase = (previous: FileCommit, current: FileCommit) => {
  const gap = previous.date.getTime() - current.date.getTime();
  if (gap > THIRTY_DAYS_MS) {
    return true;
  }

  if (isTurningPointCommit(current)) {
    return true;
  }

  const totalLines = current.insertions + current.deletions;
  const largeRelativeChange = totalLines > 100 && current.insertions > current.deletions * 2;
  return largeRelativeChange;
};

export const chunkCommits = (commits: FileCommit[]): CommitPhase[] => {
  if (commits.length === 0) {
    return [];
  }

  const chronological = [...commits].reverse();
  const phaseGroups: FileCommit[][] = [];
  let currentGroup: FileCommit[] = [chronological[0]!];

  for (let index = 1; index < chronological.length; index += 1) {
    const commit = chronological[index]!;
    const previous = chronological[index - 1]!;

    if (shouldStartNewPhase(previous, commit)) {
      phaseGroups.push(currentGroup);
      currentGroup = [commit];
    } else {
      currentGroup.push(commit);
    }
  }

  phaseGroups.push(currentGroup);

  return phaseGroups.map((group, index) => {
    const startDate = group[0]!.date;
    const endDate = group[group.length - 1]!.date;
    const turningPoint = group.some((commit) => isTurningPointCommit(commit));

    return {
      id: `phase-${index + 1}`,
      title: phaseTitleFor(group),
      commits: [...group].reverse(),
      startDate,
      endDate,
      turningPoint,
      keyChanges: keyChangesFor(group),
    };
  });
};

export class ChunkerService extends Context.Service<ChunkerService>()("ChunkerService", {
  make: Effect.succeed({
    chunkCommits,
  }),
}) {}

export const ChunkerLive = Layer.effect(ChunkerService, ChunkerService.make);
