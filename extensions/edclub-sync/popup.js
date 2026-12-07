"use strict";
let packet = null;
const read = document.getElementById("read"),
  send = document.getElementById("send"),
  status = document.getElementById("status"),
  preview = document.getElementById("preview");
read.addEventListener("click", async () => {
  packet = null;
  preview.hidden = true;
  read.disabled = true;
  status.textContent = "Reading visible stats…";
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    const url = new URL(tab?.url || "");
    if (
      url.protocol !== "https:" ||
      !["edclub.com", "www.edclub.com"].includes(url.hostname) ||
      url.pathname !== "/student/stats"
    )
      throw Error("Open Edclub Stats and choose a typing subject first.");
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["collector.js"],
    });
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        try {
          return {
            packet: globalThis.RoutinoEdclub.read(document, location.href),
          };
        } catch (e) {
          return { error: e.message };
        }
      },
    });
    if (result?.result?.error) throw Error(result.result.error);
    if (!result?.result?.packet) throw Error("Could not read the stats page.");
    packet = result.result.packet;
    document.getElementById("scope").textContent = packet.scope;
    const list = document.getElementById("metrics");
    list.replaceChildren();
    for (const [label, value] of [
      [
        "Reported speed",
        packet.summary.wpm === undefined
          ? "Unavailable"
          : packet.summary.wpm + " WPM",
      ],
      [
        "Reported accuracy",
        packet.summary.accuracy === undefined
          ? "Unavailable"
          : packet.summary.accuracy + "%",
      ],
      [
        "Reported time",
        packet.summary.durationSeconds === undefined
          ? "Unavailable"
          : Math.round(packet.summary.durationSeconds / 60) + " min",
      ],
    ]) {
      const dt = document.createElement("dt"),
        dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      list.append(dt, dd);
    }
    document.getElementById("dates").textContent = packet.practiceDates.length
      ? `Visible practice dates: ${packet.practiceDates.join(", ")}`
      : "No dated WPM attempts visible. Only the summary will be updated.";
    status.textContent = "Ready to preview. Nothing has been sent or saved.";
    preview.hidden = false;
  } catch (e) {
    status.textContent = e.message || "Unable to read this page.";
  } finally {
    read.disabled = false;
  }
});
send.addEventListener("click", async () => {
  if (!packet) return;
  const destination = document.getElementById("destination").value;
  if (
    !["http://localhost:3000", "https://getroutino.vercel.app"].includes(
      destination,
    )
  )
    return;
  send.disabled = true;
  try {
    await chrome.tabs.create({
      url:
        destination +
        "/typing-sync#edclub=" +
        encodeURIComponent(JSON.stringify(packet)),
    });
    status.textContent =
      "Preview opened. Confirm the account and changes in Routino.";
  } catch (e) {
    status.textContent = e.message || "Could not open Routino.";
  } finally {
    send.disabled = false;
  }
});
