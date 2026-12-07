/** Request-local timings only: no account IDs, query text, or record contents. */
export function createServerTiming(now = () => performance.now()) {
  const started = now(),
    phases: string[] = [];
  return {
    async measure<T>(
      name: "auth" | "database",
      work: () => Promise<T>,
    ): Promise<T> {
      const start = now();
      try {
        return await work();
      } finally {
        phases.push(`${name};dur=${Math.max(0, now() - start).toFixed(1)}`);
      }
    },
    header() {
      return [
        ...phases,
        `total;dur=${Math.max(0, now() - started).toFixed(1)}`,
      ].join(", ");
    },
  };
}
