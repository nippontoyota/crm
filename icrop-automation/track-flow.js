/**
 * Flow tracker — NOT part of the automation. Opens the same saved i-CROP session (shares
 * .user-data with fill-customer.js, so stop that script first) and logs every click, change
 * and focus you make by hand: element tag, id, name, type, visible text and value, the nearest
 * ancestor element that has its own id (so a field/button can be scoped even when its own id
 * is reused or missing), a short CSS path, nearby label/cell text, and the screen URL at the
 * time. Use this to map out a flow precisely enough to wire straight into fill-customer.js.
 *
 * Writes each event as one JSON line to flow-log.jsonl (gitignored) and prints a short form
 * to the console as you click. Passwords are never logged (password-type inputs are skipped).
 *
 * Runs in Microsoft Edge (requires it installed, which it is by default on Windows).
 *
 * Usage:
 *   npm run track
 *   (log in / click around by hand in the browser that opens; Ctrl+C here when done)
 */

const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

// Edge gets its own profile dir — sharing .user-data with the Chromium-based scripts can leave
// a stale lock that makes Edge refuse to open ("existing browser session").
const USER_DATA_DIR = path.join(__dirname, ".user-data-edge");
const LOG_FILE = path.join(__dirname, "flow-log.jsonl");

const ICROP_URL =
  process.env.ICROP_URL ||
  "https://nextgenicrop.tkm.co.in/i-CROPV4/(3d72ab69ce424e4bb50e7cec9eb0c27d)/A0/SC3A00001/SC3A00001#_";

function describeElement(info) {
  const parts = [info.tag];
  if (info.id) parts.push(`#${info.id}`);
  if (info.name) parts.push(`[name=${info.name}]`);
  if (info.inputType) parts.push(`(${info.inputType})`);
  let line = `${info.event.padEnd(7)} ${parts.join(" ")}`;
  if (info.text) line += ` "${info.text}"`;
  if (info.value !== undefined && info.value !== null) line += ` = "${info.value}"`;
  if (info.parentId) line += `  [in #${info.parentId}]`;
  if (info.labelContext) line += `  {near: "${info.labelContext}"}`;
  return line;
}

async function main() {
  const logStream = fs.createWriteStream(LOG_FILE, { flags: "a" });
  console.log(`Logging every click/change/focus to ${LOG_FILE}\n`);

  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    channel: "msedge",
    headless: false,
    viewport: { width: 1280, height: 900 },
  });
  const page = context.pages()[0] || (await context.newPage());

  await page.exposeFunction("__reportFlowEvent", (info) => {
    info.ts = new Date().toISOString();
    info.url = page.url();
    logStream.write(JSON.stringify(info) + "\n");
    console.log(describeElement(info));
  });

  async function installTracker() {
    await page.evaluate(() => {
      if (window.__flowTrackerInstalled) return;
      window.__flowTrackerInstalled = true;

      // Nearest ancestor with its own id — lets a field/button be scoped (e.g. "inside
      // #SC3A10002") even if its own id turns out to repeat or change between records.
      function closestIdAncestor(el) {
        let p = el.parentElement;
        while (p) {
          if (p.id) return { id: p.id, tag: p.tagName.toLowerCase() };
          p = p.parentElement;
        }
        return null;
      }

      // A short tag/id/class path from a nearby ancestor down to this element, for building
      // a CSS selector when the element's own id is absent or not unique.
      function cssPath(el, maxDepth) {
        const parts = [];
        let node = el;
        let depth = 0;
        while (node && node.nodeType === 1 && depth < maxDepth) {
          let part = node.tagName.toLowerCase();
          if (node.id) {
            parts.unshift(`${part}#${node.id}`);
            break;
          }
          if (typeof node.className === "string" && node.className.trim()) {
            part += "." + node.className.trim().split(/\s+/).slice(0, 2).join(".");
          }
          parts.unshift(part);
          node = node.parentElement;
          depth++;
        }
        return parts.join(" > ");
      }

      // The label i-CROP's table layout puts next to a field: nearest <td>/<tr> text, minus
      // the field's own current value, so it reads as "Mobile" rather than "Mobile 98765...".
      function labelContext(el) {
        const cell = el.closest("td, th, label");
        if (!cell) return null;
        let text = cell.textContent.trim().replace(/\s+/g, " ");
        if (el.value) text = text.replace(el.value, "").trim();
        text = text.slice(0, 40);
        return text || null;
      }

      function describe(el, eventName) {
        if (!el || el === document) return null;
        const tag = el.tagName ? el.tagName.toLowerCase() : "";
        const inputType = el.type || null;
        if (inputType === "password") return null; // never log password fields
        let value;
        if (tag === "select") {
          const opt = el.options && el.options[el.selectedIndex];
          value = opt ? opt.text : el.value;
        } else if (tag === "input" || tag === "textarea") {
          value = el.value;
        }
        let text = (el.textContent || el.value || "").trim().replace(/\s+/g, " ").slice(0, 60);
        if (tag === "select" || tag === "input" || tag === "textarea") text = "";
        const parent = closestIdAncestor(el);
        return {
          event: eventName,
          tag,
          id: el.id || null,
          name: el.name || null,
          inputType,
          text: text || null,
          value: value !== undefined ? String(value).slice(0, 80) : null,
          parentId: parent?.id || null,
          parentTag: parent?.tag || null,
          cssPath: cssPath(el, 5),
          labelContext: labelContext(el),
        };
      }

      ["click", "change", "focus"].forEach((eventName) => {
        document.addEventListener(
          eventName,
          (e) => {
            const info = describe(e.target, eventName);
            if (info) window.__reportFlowEvent(info);
          },
          true,
        );
      });
    });
  }

  await page.goto(ICROP_URL, { waitUntil: "domcontentloaded" });
  await installTracker();

  // i-CROP navigates within the same document via AJAX in places, and does full loads in
  // others — reinstall after every load so tracking survives both.
  page.on("load", () => installTracker().catch(() => {}));
  page.on("framenavigated", () => installTracker().catch(() => {}));

  console.log("Log in and click around by hand. Every click/change/focus prints here and appends to flow-log.jsonl.");
  console.log("Press Ctrl+C to stop.\n");

  await new Promise(() => {}); // run until Ctrl+C
}

main().catch((err) => {
  console.error("Tracker failed:", err);
  process.exit(1);
});
