import type { Job } from "./job.ts";
import type { JobDispatcher } from "./ports.ts";
import { runJob, type RunnerDeps } from "./runner.ts";

/** Local development without Cloud Tasks: run the job at once, in this process. Delayed jobs are not supported. */
export class InlineJobDispatcher implements JobDispatcher {
  runner: RunnerDeps | undefined;

  async dispatch(job: Pick<Job, "id" | "runAt">): Promise<void> {
    if (!this.runner) throw new Error("Job runner is not ready");
    await runJob(this.runner, job.id);
  }
}
