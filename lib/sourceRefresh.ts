/** One browser-side read at a time; user-requested flags join the pending read. */
export type SourceRefreshFlags = {
  notify?: boolean;
  resetPages?: boolean;
  force?: boolean;
};
export function createSourceRefreshGate(timeoutMs = 20_000, cooldownMs = 1000) {
  let generation = 0,
    lastStarted = -Infinity;
  let pending: {
    flags: SourceRefreshFlags;
    controller: AbortController;
    promise: Promise<void>;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  return {
    run(
      work: (request: {
        signal: AbortSignal;
        flags: SourceRefreshFlags;
        isCurrent: () => boolean;
      }) => Promise<void>,
      flags: SourceRefreshFlags = {},
    ) {
      if (pending && flags.force) {
        generation++;
        clearTimeout(pending.timer);
        pending.controller.abort();
        pending = null;
      }
      if (pending) {
        for (const key of ["notify", "resetPages", "force"] as const)
          if (flags[key]) pending.flags[key] = true;
        return pending.promise;
      }
      if (
        !flags.force &&
        !flags.notify &&
        !flags.resetPages &&
        Date.now() - lastStarted < cooldownMs
      )
        return Promise.resolve();
      lastStarted = Date.now();
      const version = generation,
        controller = new AbortController();
      const job = {
        flags: { ...flags },
        controller,
        promise: Promise.resolve(),
        timer: setTimeout(() => controller.abort(), timeoutMs),
      };
      pending = job;
      job.promise = Promise.resolve()
        .then(() => {
          if (generation === version && !controller.signal.aborted)
            return work({
              signal: controller.signal,
              flags: job.flags,
              isCurrent: () => generation === version,
            });
        })
        .finally(() => {
          clearTimeout(job.timer);
          if (pending === job) pending = null;
        });
      return job.promise;
    },
    cancel() {
      generation++;
      if (pending) {
        clearTimeout(pending.timer);
        pending.controller.abort();
        pending = null;
      }
      lastStarted = -Infinity;
    },
  };
}
