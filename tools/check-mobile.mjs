#!/usr/bin/env node
// Phone check for Mashu's Diary. Opens the site in headless Chrome at real phone sizes and
// checks that nothing overflows the screen, tap targets are big enough, inputs won't make
// iOS zoom in, and runs the axe accessibility checker (WCAG 2.2 A/AA rules).
//
//   node tools/check-mobile.mjs        (needs Node 22+ and Google Chrome; exits 1 on problems)
//
// Set CHROME_PATH if Chrome isn't in the default macOS location.
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const AXE_URL = "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js";
const SITE = pathToFileURL(resolve(import.meta.dirname, "../index.html")).href;
const MIN_TARGET = 24; // WCAG 2.2 "Target Size (Minimum)", in CSS pixels
const MIN_INPUT_FONT = 16; // iOS zooms the page when focusing an input with smaller text

const DEVICES = [
  { name: "iPhone 15", width: 393, height: 852, scale: 3 },
  { name: "iPhone SE", width: 375, height: 667, scale: 2 },
  { name: "small Android", width: 320, height: 640, scale: 2 },
];

const progress = (page) => ({ version: 3, page, finished: [], collected: ["我", "猫", "喜欢"], practised: [], srs: {}, written: [], pinyin: "auto" });
// A review deck with a few words due now, for the Review tab.
const withDueWords = (state) => {
  const now = Date.now(), day = 86400000;
  const words = ["猫", "茶", "书", "喝", "看"];
  return { ...state, practised: words, srs: Object.fromEntries(words.map((w, n) => [w, { s: 3, d: 5, reps: 1, lapses: 0, last: now - (4 + n) * day, due: now - day }])) };
};

// Each scenario loads the site with some saved progress, then puts it into a state to check.
const SCENARIOS = [
  { name: "first page", state: progress(0) },
  { name: "week 4 sentence typing", state: progress(24), action: `document.querySelector(".ink").scrollIntoView()` },
  { name: "page menu open", state: progress(9), action: `document.querySelector(".jump-toggle").click(); document.querySelector(".pager").scrollIntoView({ block: "end" })` },
  { name: "word card open", state: progress(0), action: `document.querySelector(".story .word").click()` },
  { name: "English meaning open", state: progress(14), action: `document.querySelector(".story .tr-btn").click()` },
  { name: "notebook", state: progress(3), action: `document.querySelector('.tab[data-view="notebook"]').click()` },
  { name: "review tab", state: withDueWords(progress(0)), action: `document.querySelector('.tab[data-view="review"]').click()` },
  {
    name: "writing practice",
    state: progress(0),
    // Opens the ✍️ dialog from a word card and waits for the stroke data to load.
    action: `(async () => {
      document.querySelector(".story .word").click();
      document.getElementById("card-write").click();
      for (let t = 0; t < 50 && !document.querySelector("#writer-target svg"); t++) await new Promise((r) => setTimeout(r, 100));
    })()`,
  },
];

// Runs inside the page; returns hard problems and softer warnings.
const PAGE_CHECKS = `(() => {
  const problems = [], warnings = [];
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
  const label = (el) => {
    const name = el.id ? "#" + el.id : el.className ? "." + String(el.className).split(" ")[0] : el.tagName.toLowerCase();
    const text = el.matches("select, input") ? "" : el.textContent.trim().replace(/\\s+/g, " ").slice(0, 24); // "\\s": this code lives in a template string
    return name + (text ? ' "' + text + '"' : "");
  };

  if (document.documentElement.scrollWidth > innerWidth + 1) {
    problems.push("page scrolls sideways: content is " + document.documentElement.scrollWidth + "px wide on a " + innerWidth + "px screen");
  }
  for (const el of document.querySelectorAll(".jump-menu:not([hidden]), .card:not([hidden])")) {
    const r = el.getBoundingClientRect();
    if (r.left < 0 || r.right > innerWidth + 1) problems.push(label(el) + " sticks out of the screen (" + Math.round(r.left) + "px to " + Math.round(r.right) + "px)");
  }
  for (const el of document.querySelectorAll("button, input, select, summary, a[href]")) {
    if (!visible(el) || el.closest("[hidden]")) continue;
    const r = el.getBoundingClientRect();
    if (Math.round(r.width) >= ${MIN_TARGET} && Math.round(r.height) >= ${MIN_TARGET}) continue;
    const size = Math.round(r.width) + "×" + Math.round(r.height) + "px";
    // WCAG exempts targets inside a line of text, but small ones are still fiddly on a phone.
    if (el.matches(".word")) warnings.push("inline word " + label(el) + " is " + size);
    else problems.push("tap target " + label(el) + " is only " + size + " (needs ${MIN_TARGET}×${MIN_TARGET})");
  }
  for (const el of document.querySelectorAll("input, select, textarea")) {
    if (!visible(el)) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < ${MIN_INPUT_FONT}) problems.push(label(el) + " text is " + size + "px, so iOS will zoom in when it's tapped (needs ${MIN_INPUT_FONT}px)");
  }
  return { problems: [...new Set(problems)], warnings: [...new Set(warnings)] };
})()`;

const AXE_RUN = `axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })
  .then((r) => r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")), count: v.nodes.length })))`;

// ---------- Minimal Chrome DevTools Protocol client ----------

async function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), "mashu-check-"));
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--remote-debugging-port=0", "--allow-file-access-from-files", `--user-data-dir=${profile}`, "about:blank"]);
  const port = await new Promise((ok, fail) => {
    chrome.on("error", fail);
    chrome.stderr.on("data", (d) => {
      const m = String(d).match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
      if (m) ok(m[1]);
    });
    setTimeout(() => fail(new Error("Chrome didn't start; set CHROME_PATH?")), 15000);
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((ok) => ws.addEventListener("open", ok, { once: true }));

  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { ok, fail } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      listeners.get(msg.method)();
      listeners.delete(msg.method);
    }
  });
  const send = (method, params = {}) => new Promise((ok, fail) => {
    const id = ++nextId;
    pending.set(id, { ok, fail });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const once = (method) => new Promise((ok) => listeners.set(method, ok));
  const close = async () => {
    ws.close();
    const exited = new Promise((ok) => chrome.once("exit", ok));
    chrome.kill();
    await exited; // Chrome writes to its profile until it exits
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  };
  return { send, once, close };
}

async function evaluate(cdp, expression) {
  const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}

async function load(cdp, url) {
  const loaded = cdp.once("Page.loadEventFired");
  await cdp.send("Page.navigate", { url });
  await loaded;
}

// ---------- Run ----------

const axeSource = await (await fetch(AXE_URL)).text();
const shots = join(tmpdir(), "mashu-phone-check");
mkdirSync(shots, { recursive: true });

const cdp = await launchChrome();
let failed = 0;
const allWarnings = new Set();
const axeFindings = new Map();

try {
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });

  for (const device of DEVICES) {
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: device.width, height: device.height, deviceScaleFactor: device.scale, mobile: true });
    console.log(`\n${device.name} (${device.width}×${device.height})`);

    for (const scenario of SCENARIOS) {
      await load(cdp, SITE);
      await evaluate(cdp, `localStorage.setItem("mashu-diary-v1", ${JSON.stringify(JSON.stringify(scenario.state))})`);
      await load(cdp, SITE);
      await evaluate(cdp, "document.fonts.ready.then(() => true)");
      if (scenario.action) await evaluate(cdp, scenario.action);
      await evaluate(cdp, "new Promise((ok) => setTimeout(ok, 300))"); // let animations settle

      const { problems, warnings } = await evaluate(cdp, PAGE_CHECKS);
      await evaluate(cdp, axeSource);
      for (const v of await evaluate(cdp, AXE_RUN)) {
        const key = `${v.id}: ${v.help}`;
        const seen = axeFindings.get(key) ?? { ...v, where: new Set() };
        seen.where.add(`${device.name} / ${scenario.name}`);
        axeFindings.set(key, seen);
      }
      warnings.forEach((w) => allWarnings.add(w));

      const file = join(shots, `${device.width}-${scenario.name.replace(/\W+/g, "-")}.png`);
      writeFileSync(file, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64"));

      if (problems.length) failed += problems.length;
      console.log(`  ${problems.length ? "✗" : "✓"} ${scenario.name}`);
      problems.forEach((p) => console.log(`      ${p}`));
    }
  }
} finally {
  await cdp.close();
}

if (axeFindings.size) {
  console.log("\nAccessibility (axe, WCAG 2.2 AA):");
  for (const [key, v] of axeFindings) {
    console.log(`  ✗ [${v.impact}] ${key} (${v.count} element${v.count === 1 ? "" : "s"}, e.g. ${v.targets.join(", ")})`);
    console.log(`      seen in: ${[...v.where].slice(0, 3).join("; ")}${v.where.size > 3 ? ` and ${v.where.size - 3} more` : ""}`);
  }
  failed += axeFindings.size;
} else {
  console.log("\nAccessibility (axe, WCAG 2.2 AA): ✓ no violations");
}
if (allWarnings.size) {
  console.log(`\nWarnings (allowed by WCAG, but worth knowing): ${[...allWarnings].slice(0, 5).join("; ")}${allWarnings.size > 5 ? ` and ${allWarnings.size - 5} more` : ""}`);
}
console.log(`\nScreenshots: ${shots}`);
console.log(failed ? `\n${failed} problem(s) found.` : "\nAll phone checks passed.");
process.exit(failed ? 1 : 0);
