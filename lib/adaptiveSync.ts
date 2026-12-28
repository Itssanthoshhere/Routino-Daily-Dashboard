/** Browser-only polling for account workspace reads. Writes remain independent. */
export type SyncScope = "core" | "trackers";
export function syncPollDelay(lastActivity: number, now: number) {
  const idle = Math.max(0, now - lastActivity);
  return idle < 120000 ? 30000 : idle < 600000 ? 120000 : 300000;
}

type WireResponse = { body: string; headers: Record<string, string> };
type Options = {
  account: string;
  scope: SyncScope;
  check: (full: boolean) => Promise<unknown> | void;
  receive: (response: Response) => void;
};
export type AdaptiveSync = { publish: (response: Response) => void; stop: () => void };

function unpack(value: WireResponse) {
  return new Response(value.body, { status: 200, headers: value.headers });
}

export function startAdaptiveSync({ account, scope, check, receive }: Options): AdaptiveSync {
  let stopped = false,
    leader = false,
    locking = false,
    fallback = false,
    checking = false;
  let release: (() => void) | undefined;
  let timer: number | undefined, election: number | undefined, retry: number | undefined;
  let lastActivity = Date.now(),
    lastCheck = 0,
    lastSignal = 0;
  let cached: WireResponse | undefined;
  let channel: BroadcastChannel | undefined;
  const name = "routino-sync:" + scope + ":" + account.trim().toLowerCase();
  const visible = () => !stopped && document.visibilityState === "visible";
  const send = (message: object) => {
    try {
      channel?.postMessage(message);
    } catch {}
  };
  const schedule = () => {
    window.clearTimeout(timer);
    if (!visible() || (!leader && !fallback)) return;
    const delay = syncPollDelay(lastActivity, Date.now());
    timer = window.setTimeout(() => run(false), Math.max(1000, delay - (Date.now() - lastCheck)));
  };
  const run = (full: boolean) => {
    if (!visible() || (!leader && !fallback)) return;
    if (checking) {
      schedule();
      return;
    }
    if (Date.now() - lastCheck < 1000) {
      schedule();
      return;
    }
    lastCheck = Date.now();
    checking = true;
    try {
      void Promise.resolve(check(full))
        .catch(() => {})
        .finally(() => {
          checking = false;
        });
    } catch {
      checking = false;
    }
    schedule();
  };
  const elect = () => {
    window.clearTimeout(election);
    if (!visible() || leader || fallback || locking) return;
    if (!navigator.locks || !channel) {
      fallback = true;
      run(false);
      return;
    }
    locking = true;
    void navigator.locks
      .request(name, { ifAvailable: true }, async (lock) => {
        locking = false;
        if (!lock || !visible()) return;
        leader = true;
        run(!cached);
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        release = undefined;
        leader = false;
        window.clearTimeout(timer);
      })
      .catch(() => {
        locking = false;
        channel?.close();
        channel = undefined;
        if (visible()) {
          fallback = true;
          run(false);
        }
      })
      .finally(() => {
        if (visible() && !leader && !fallback) {
          send({ type: "check" });
          election = window.setTimeout(elect, 5000);
        }
      });
  };
  if (navigator.locks && typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(name);
      channel.onmessage = (event) => {
        const message = event.data;
        if (stopped || !message || typeof message !== "object") return;
        if (message.type === "activity" && typeof message.at === "number") {
          lastActivity = Math.max(lastActivity, Math.min(Date.now(), message.at));
          if (leader) schedule();
        } else if (message.type === "check" && leader) {
          if (Date.now() - lastCheck >= 1000) run(!cached);
          else if (cached) send({ type: "response", value: cached });
        } else if (
          message.type === "response" &&
          typeof message.value?.body === "string" &&
          message.value.headers &&
          typeof message.value.headers === "object"
        ) {
          cached = message.value as WireResponse;
          if (visible()) receive(unpack(cached));
        } else if (
          message.type === "error" &&
          typeof message.body === "string" &&
          [401, 403, 429, 500, 503].includes(message.status) &&
          visible()
        ) {
          receive(
            new Response(message.body, {
              status: message.status,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
      };
    } catch {
      channel = undefined;
    }
  }
  const activity = () => {
    const now = Date.now();
    if (!visible() || now - lastSignal < 15000) return;
    lastSignal = now;
    lastActivity = now;
    send({ type: "activity", at: now });
    if (leader || fallback) {
      if (now - lastCheck >= 30000) run(false);
      else schedule();
    }
  };
  const wake = () => {
    if (!visible()) {
      window.clearTimeout(timer);
      window.clearTimeout(election);
      release?.();
      return;
    }
    lastActivity = Date.now();
    send({ type: "activity", at: lastActivity });
    if (leader || fallback) run(false);
    else {
      send({ type: "check" });
      elect();
    }
  };
  const onFocus = () => wake();
  window.addEventListener("focus", onFocus);
  window.addEventListener("online", onFocus);
  window.addEventListener("pageshow", onFocus);
  document.addEventListener("visibilitychange", wake);
  for (const event of ["pointerdown", "keydown", "input", "scroll"])
    window.addEventListener(event, activity, { passive: true, capture: true });
  if (!channel) fallback = true;
  if (visible()) {
    send({ type: "activity", at: lastActivity });
    if (fallback) run(false);
    else {
      elect();
      send({ type: "check" });
    }
  }
  return {
    publish(response) {
      if (stopped || !channel) return;
      if ([401, 403, 429, 500, 503].includes(response.status)) {
        void response
          .clone()
          .text()
          .then((body) => {
            if (!stopped) send({ type: "error", body, status: response.status });
          })
          .catch(() => {});
        return;
      }
      if (response.status !== 200 && response.status !== 304) return;
      if (response.status === 304) {
        const tag = response.headers.get("ETag");
        if (!cached || !tag || cached.headers.etag !== tag) {
          if (leader) {
            window.clearTimeout(retry);
            retry = window.setTimeout(() => run(true), 1100);
          }
          return;
        }
        const updated = response.headers.get("X-Workspace-Updated-At");
        if (updated) cached.headers["x-workspace-updated-at"] = updated;
        send({ type: "response", value: cached });
        return;
      }
      const headers: Record<string, string> = {};
      for (const key of ["etag", "x-workspace-updated-at"]) {
        const value = response.headers.get(key);
        if (value) headers[key] = value;
      }
      void response
        .clone()
        .text()
        .then((body) => {
          if (stopped) return;
          try {
            const data = JSON.parse(body);
            if (
              typeof data.email !== "string" ||
              data.email.trim().toLowerCase() !== account.trim().toLowerCase()
            )
              return;
          } catch {
            return;
          }
          cached = { body, headers };
          send({ type: "response", value: cached });
        })
        .catch(() => {});
    },
    stop() {
      stopped = true;
      release?.();
      window.clearTimeout(timer);
      window.clearTimeout(election);
      window.clearTimeout(retry);
      channel?.close();
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
      window.removeEventListener("pageshow", onFocus);
      document.removeEventListener("visibilitychange", wake);
      for (const event of ["pointerdown", "keydown", "input", "scroll"])
        window.removeEventListener(event, activity, true);
    },
  };
}
