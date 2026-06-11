import type { FileCommit } from "./gitTypes";

const COMMIT_MARKER = "@@@";
const FIELD_SEP = "\x1f";

export const parseGitLogOutput = (output: string): FileCommit[] => {
  const commits: FileCommit[] = [];
  const blocks = output
    .split(COMMIT_MARKER)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  for (const block of blocks) {
    const lines = block.split("\n");
    const header = lines[0]?.trim();
    if (!header) {
      continue;
    }

    const fields = header.split(FIELD_SEP);
    if (fields.length < 6) {
      continue;
    }

    const [hash, shortHash, authorName, authorEmail, dateRaw, subject, ...bodyParts] = fields;
    if (!hash || !shortHash || !authorName || !authorEmail || !dateRaw || !subject) {
      continue;
    }

    let insertions = 0;
    let deletions = 0;
    let filesChanged = 0;

    for (const line of lines.slice(1)) {
      if (!line.trim()) {
        continue;
      }

      const match = /^(\d+|-)\t(\d+|-)\t/.exec(line);
      if (!match) {
        continue;
      }

      filesChanged += 1;
      const added = match[1] === "-" ? 0 : Number.parseInt(match[1]!, 10);
      const removed = match[2] === "-" ? 0 : Number.parseInt(match[2]!, 10);
      insertions += added;
      deletions += removed;
    }

    commits.push({
      hash,
      shortHash,
      authorName,
      authorEmail,
      date: new Date(dateRaw),
      subject,
      body: bodyParts.join(FIELD_SEP).trim(),
      insertions,
      deletions,
      filesChanged,
    });
  }

  return commits;
};
