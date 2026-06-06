import { HttpApi } from "effect/unstable/httpapi"
import { HealthApi } from "./health/HealthApi"

export class Api extends HttpApi.make("git-blame-narrator-api").add(HealthApi) {}
