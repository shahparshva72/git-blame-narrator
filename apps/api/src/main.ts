import { NodeRuntime } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { AppLive } from "./AppLive";
import { AppConfig } from "./config/AppConfig";

Effect.gen(function* () {
  const port = yield* AppConfig.port;
  yield* Layer.launch(AppLive(port));
}).pipe(NodeRuntime.runMain);
