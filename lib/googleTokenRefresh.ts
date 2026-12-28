type AccessToken = { accessToken: string; expiresAt: number };
type Entry = { value?: AccessToken; pending?: Promise<string> };

/** Server-process-only, bounded cache. Callers must authenticate before every lookup. */
export class GoogleTokenRefreshCache {
  private entries = new Map<string, Entry>();
  constructor(
    private now: () => number = Date.now,
    private limit = 256,
  ) {}

  async get(key: string, refresh: () => Promise<AccessToken>): Promise<string> {
    const previous = this.entries.get(key);
    if (previous?.value && previous.value.expiresAt > this.now() + 60000)
      return previous.value.accessToken;
    if (previous?.pending) return previous.pending;
    for (const [id, entry] of Array.from(this.entries)) {
      if (!entry.pending && (!entry.value || entry.value.expiresAt <= this.now() + 60000))
        this.entries.delete(id);
    }
    if (this.entries.size >= this.limit) this.entries.delete(this.entries.keys().next().value!);
    const entry: Entry = {};
    this.entries.set(key, entry);
    entry.pending = Promise.resolve()
      .then(refresh)
      .then((value) => {
        if (
          !value.accessToken ||
          !Number.isFinite(value.expiresAt) ||
          value.expiresAt <= this.now()
        )
          throw new Error("Invalid Google token refresh response.");
        entry.value = value;
        entry.pending = undefined;
        return value.accessToken;
      })
      .catch((error) => {
        if (this.entries.get(key) === entry) this.entries.delete(key);
        throw error;
      });
    return entry.pending;
  }
}
