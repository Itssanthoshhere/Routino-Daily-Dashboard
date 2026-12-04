/** Leave room for the route to return before its hosting deadline. */
export function backupSignal(deadline: number, maximum = 10_000): AbortSignal {
  const remaining = Math.floor(deadline - Date.now());
  if (remaining <= 0)
    throw new Error("Backup time budget exhausted. Retry to continue.");
  return AbortSignal.timeout(Math.min(maximum, remaining));
}
export async function backupText(
  stream: ReadableStream<Uint8Array>,
  deadline: number,
): Promise<string> {
  const reader = stream.getReader(),
    signal = backupSignal(deadline);
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder();
  let text = "";
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    signal.removeEventListener("abort", cancel);
    await reader.cancel().catch(() => {});
  }
}
