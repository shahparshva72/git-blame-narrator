import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup } from "effect/unstable/httpapi";
import {
  NotFoundError,
  RateLimitError,
  RepoAccessDeniedError,
  UnauthorizedError,
} from "../../errors";

export class NarrativeAuthorSchema extends Schema.Class<NarrativeAuthorSchema>(
  "NarrativeAuthorSchema",
)({
  name: Schema.String,
  email: Schema.String,
}) {}

export class NarrativeCommitSchema extends Schema.Class<NarrativeCommitSchema>(
  "NarrativeCommitSchema",
)({
  hash: Schema.String,
  shortHash: Schema.String,
  author: NarrativeAuthorSchema,
  date: Schema.Date,
  message: Schema.String,
}) {}

export class NarrativePhaseSchema extends Schema.Class<NarrativePhaseSchema>(
  "NarrativePhaseSchema",
)({
  id: Schema.String,
  title: Schema.String,
  summary: Schema.String,
  startDate: Schema.Date,
  endDate: Schema.Date,
  turningPoint: Schema.Boolean,
  keyChanges: Schema.Array(Schema.String),
  commits: Schema.Array(NarrativeCommitSchema),
}) {}

export class AuthorInfluenceSchema extends Schema.Class<AuthorInfluenceSchema>(
  "AuthorInfluenceSchema",
)({
  author: NarrativeAuthorSchema,
  commits: Schema.Number,
  linesAdded: Schema.Number,
  linesRemoved: Schema.Number,
  firstCommit: Schema.Date,
  lastCommit: Schema.Date,
  impactScore: Schema.Number,
  keyContributions: Schema.Array(Schema.String),
}) {}

export class FileNarrativeResponse extends Schema.Class<FileNarrativeResponse>(
  "FileNarrativeResponse",
)({
  id: Schema.String,
  repo: Schema.String,
  filePath: Schema.String,
  isPrivate: Schema.Boolean,
  generatedAt: Schema.Date,
  totalCommits: Schema.Number,
  totalAuthors: Schema.Number,
  phases: Schema.Array(NarrativePhaseSchema),
  keyShapers: Schema.Array(AuthorInfluenceSchema),
  turningPoints: Schema.Array(NarrativePhaseSchema),
  fullStory: Schema.String,
}) {}

export class CreateNarrativeRequest extends Schema.Class<CreateNarrativeRequest>(
  "CreateNarrativeRequest",
)({
  repoUrl: Schema.String,
  filePath: Schema.String,
}) {}

export class NarrativeSummarySchema extends Schema.Class<NarrativeSummarySchema>(
  "NarrativeSummarySchema",
)({
  id: Schema.String,
  repo: Schema.String,
  filePath: Schema.String,
  isPrivate: Schema.Boolean,
  generatedAt: Schema.Date,
  totalCommits: Schema.Number,
  totalAuthors: Schema.Number,
}) {}

export class NarrativeListResponse extends Schema.Class<NarrativeListResponse>(
  "NarrativeListResponse",
)({
  narratives: Schema.Array(NarrativeSummarySchema),
}) {}

export class CommitDiffResponse extends Schema.Class<CommitDiffResponse>("CommitDiffResponse")({
  hash: Schema.String,
  filePath: Schema.String,
  diff: Schema.String,
}) {}

export class CreateNarrativeAsyncResponse extends Schema.Class<CreateNarrativeAsyncResponse>(
  "CreateNarrativeAsyncResponse",
)({
  async: Schema.Literal(true),
  jobId: Schema.String,
}) {}

export class CreateNarrativeSyncResponse extends Schema.Class<CreateNarrativeSyncResponse>(
  "CreateNarrativeSyncResponse",
)({
  async: Schema.Literal(false),
  narrative: FileNarrativeResponse,
}) {}

export const CreateNarrativeResponse = Schema.Union([
  CreateNarrativeAsyncResponse,
  CreateNarrativeSyncResponse,
]);

export class NarrativeApi extends HttpApiGroup.make("narratives", { topLevel: true })
  .add(
    HttpApiEndpoint.get("list", "/narratives", {
      success: NarrativeListResponse,
      error: UnauthorizedError,
    }),
    HttpApiEndpoint.post("create", "/narratives", {
      payload: CreateNarrativeRequest,
      success: CreateNarrativeResponse,
      error: Schema.Union([UnauthorizedError, RepoAccessDeniedError, RateLimitError]),
    }),
    HttpApiEndpoint.get("getById", "/narratives/:id", {
      params: {
        id: Schema.String,
      },
      success: FileNarrativeResponse,
      error: Schema.Union([NotFoundError, RepoAccessDeniedError, UnauthorizedError]),
    }),
    HttpApiEndpoint.get("getCommitDiff", "/narratives/:id/commits/:hash/diff", {
      params: {
        id: Schema.String,
        hash: Schema.String,
      },
      success: CommitDiffResponse,
      error: Schema.Union([NotFoundError, RepoAccessDeniedError, UnauthorizedError]),
    }),
    HttpApiEndpoint.get("exportMarkdown", "/narratives/:id/export.md", {
      params: {
        id: Schema.String,
      },
      success: Schema.String,
      error: Schema.Union([NotFoundError, RepoAccessDeniedError, UnauthorizedError]),
    }),
  )
  .prefix("/api") {}
