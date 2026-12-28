/* Runs only after the extension is clicked. No network, cookies or page storage access. */
(function (root) {
  const scopes = ["Typing", "Typing - Dvorak", "Typing Right Hand"];
  const normalize = (s) =>
    String(s || "")
      .replace(/[–—]/g, "-")
      .replace(/\s+/g, " ")
      .trim();
  function one(values, name) {
    const unique = [...new Set(values)];
    if (unique.length > 1)
      throw Error(`Conflicting ${name} values on this page. Nothing was collected.`);
    return unique[0];
  }
  function number(text, label, suffix, max) {
    const pattern = new RegExp(
      `(?:([\\d]+(?:\\.\\d+)?)\\s*${suffix}\\s*${label}|${label}\\s*:?\\s*([\\d]+(?:\\.\\d+)?)\\s*${suffix})`,
      "gi",
    );
    const values = [...text.matchAll(pattern)].map((m) => Number(m[1] || m[2]));
    if (values.some((n) => !Number.isFinite(n) || n < 0 || n > max))
      throw Error(`Invalid ${label}.`);
    return one(values, label);
  }
  function duration(text) {
    const token =
      "(?:\\d+\\s*(?:hours?|hrs?|h)\\s*[, ]*)?(?:\\d+\\s*(?:minutes?|mins?|m)\\s*[, ]*)?(?:\\d+\\s*(?:seconds?|secs?|s))?";
    const values = [];
    for (const pattern of [
      new RegExp(`(${token})\\s*Total time spent`, "gi"),
      new RegExp(`Total time spent\\s*:?\\s*(${token})`, "gi"),
    ])
      for (const m of text.matchAll(pattern)) {
        const s = (m[1] || "").trim();
        if (!s) continue;
        let n = 0;
        for (const p of s.matchAll(/(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)/gi)) {
          n += Number(p[1]) * (/^h/i.test(p[2]) ? 3600 : /^m/i.test(p[2]) ? 60 : 1);
        }
        values.push(n);
      }
    return one(values, "total time");
  }
  function practiceDays(text, today) {
    const headings = [...text.matchAll(/Recent attempts/gi)],
      heading = headings[headings.length - 1];
    if (!heading) return [];
    const part = text
      .slice(heading.index + heading[0].length)
      .split(/View more attempts|Yearly overview|Practice time breakdown|Activity punchcard/i)[0];
    const matches = [
      ...part.matchAll(
        /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})\b/g,
      ),
    ];
    const months = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    const days = [];
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i],
        segment = part
          .slice(m.index + m[0].length, matches[i + 1]?.index ?? part.length)
          .split(
            /View more attempts|Yearly overview|Practice time breakdown|Activity punchcard/i,
          )[0];
      if (!/\b\d+(?:\.\d+)?\s*WPM\b/i.test(segment)) continue;
      const month = months.indexOf(m[1]) + 1,
        date = `${m[3]}-${String(month).padStart(2, "0")}-${m[2].padStart(2, "0")}`,
        d = new Date(date + "T12:00:00Z");
      if (d.toISOString().slice(0, 10) === date && date <= today) days.push(date);
    }
    return [...new Set(days)].sort().slice(-100);
  }
  function parse(text, scope, url, now = new Date()) {
    const page = new URL(url);
    if (
      page.protocol !== "https:" ||
      !["www.edclub.com", "edclub.com"].includes(page.hostname) ||
      page.pathname !== "/student/stats"
    )
      throw Error("Open https://www.edclub.com/student/stats first.");
    scope = normalize(scope).replace(/^Subject:\s*/i, "");
    if (!scopes.includes(scope))
      throw Error(
        "Select Typing, Typing - Dvorak or Typing Right Hand. Overview includes non-typing activities.",
      );
    text = String(text)
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ");
    const wpm = number(text, "Avg speed", "wpm", 1000),
      accuracy = number(text, "Avg accuracy", "%", 100),
      durationSeconds = duration(text);
    if (wpm === undefined && accuracy === undefined && durationSeconds === undefined)
      throw Error(
        "No supported stats found. Wait for the page to load, use English labels, then retry.",
      );
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return {
      version: 1,
      source: "edclub",
      scope,
      observedAt: now.toISOString(),
      sourceUrl: page.origin + page.pathname,
      summary: {
        ...(wpm === undefined ? {} : { wpm }),
        ...(accuracy === undefined ? {} : { accuracy }),
        ...(durationSeconds === undefined ? {} : { durationSeconds }),
      },
      practiceDates: practiceDays(text, today),
    };
  }
  function read(doc, url) {
    const candidates = [
      ...doc.querySelectorAll('[aria-label^="Subject:"],button,[role="button"],select'),
    ].map((el) =>
      el.getAttribute("aria-label")?.startsWith("Subject:")
        ? el.getAttribute("aria-label")
        : el.tagName === "SELECT"
          ? el.selectedOptions?.[0]?.textContent
          : el.textContent,
    );
    const explicit = doc.querySelector('[aria-label^="Subject:"]')?.getAttribute("aria-label");
    const scope = explicit
      ? normalize(explicit).replace(/^Subject:\s*/i, "")
      : candidates
          .map(normalize)
          .map((s) => s.replace(/^Subject:\s*/i, ""))
          .find((s) => scopes.includes(s));
    if (!scope) throw Error("Select a typing subject in Edclub Stats before reading.");
    return parse(doc.body.innerText, scope, url);
  }
  const api = { parse, read };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RoutinoEdclub = api;
})(globalThis);
