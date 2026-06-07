import { Context, Effect, Layer } from "effect";

export class JobQueueService extends Context.Service<JobQueueService>()("JobQueueService", {
  make: Effect.succeed({}),
}) {}

export const JobQueueLive = Layer.effect(JobQueueService, JobQueueService.make);
