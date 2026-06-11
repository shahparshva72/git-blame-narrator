export type ParsedRepo = {
  slug: string;
  owner: string;
  name: string;
  cloneUrl: string;
  host: string;
};

export type FileCommit = {
  hash: string;
  shortHash: string;
  authorName: string;
  authorEmail: string;
  date: Date;
  subject: string;
  body: string;
  insertions: number;
  deletions: number;
  filesChanged: number;
};

export type CloneOptions = {
  depth?: number;
  accessToken?: string;
};
