import { Schema } from "effect";

export class GitCloneError extends Schema.TaggedErrorClass<GitCloneError>()("GitCloneError", {
  repo: Schema.String,
  message: Schema.String,
}) {}

export class GitParseError extends Schema.TaggedErrorClass<GitParseError>()("GitParseError", {
  message: Schema.String,
}) {}

export class FileNotFoundError extends Schema.TaggedErrorClass<FileNotFoundError>()(
  "FileNotFoundError",
  {
    repo: Schema.String,
    filePath: Schema.String,
  },
) {}

export class InvalidRepoUrlError extends Schema.TaggedErrorClass<InvalidRepoUrlError>()(
  "InvalidRepoUrlError",
  {
    url: Schema.String,
  },
) {}
