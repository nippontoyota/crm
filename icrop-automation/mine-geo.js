/**
 * Read-only script: walks i-CROP's cascading geography dropdowns
 * (State -> District -> City -> Location) for a chosen set of states,
 * and records every option at every level into a JSON file.
 *
 * It only selects dropdown values to make the page load the next level's
 * options. It never clicks Register/Apply/Save, so nothing is written
 * back to i-CROP.
 *
 * Usage:
 *   npm install
 *   npm run mine-geo
 *
 * Config: STATES below (edit to add/remove states). Defaults to Kerala only.
 */

const { chromium } = require("playwright");
const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");
const path = require("node:path");
const fs = require("node:fs");

const USER_DATA_DIR = path.join(__dirname, ".user-data");

const STATE_SEL = "#SC3A10002_StateList";
const DISTRICT_SEL = "#SC3A10002_DistrictList";
const CITY_SEL = "#SC3A10002_CityList";
const LOCATION_SEL = "#SC3A10002_LocationList";

// Which states to mine: { value, text } as they appear in the State dropdown.
// Defaults to Kerala only. Add more entries to widen scope.
const STATES = [{ value: "5", text: "KERALA" }];

const OUTPUT_FILE = path.join(__dirname, "geo-data.json");
const SETTLE_TIMEOUT_MS = 8000;

function nonBlankOptions(options) {
  return options.filter((o) => o.value !== "" || o.text.trim() !== "");
}

async function readOptions(page, selector) {
  // The target <select> can be briefly detached while i-CROP rebuilds it
  // during the AJAX cascade, so wait for it to be attached before reading.
  await page.waitForSelector(selector, { state: "attached", timeout: SETTLE_TIMEOUT_MS });
  return page.$eval(selector, (el) =>
    Array.from(el.options).map((o) => ({ value: o.value, text: o.text.trim() }))
  );
}

async function selectAndWaitForChange(page, sourceSel, value, targetSel) {
  await page.selectOption(sourceSel, value);

  // i-CROP seems to remove and recreate the dependent <select> (not just
  // swap its innerHTML) while the cascade loads, sometimes in more than one
  // step. So: wait for it to be attached again, then poll until its
  // innerHTML stops changing across consecutive reads (stabilized).
  await page
    .waitForFunction(
      (sel) => !!document.querySelector(sel),
      targetSel,
      { timeout: SETTLE_TIMEOUT_MS }
    )
    .catch(() => {});

  let prev = null;
  for (let i = 0; i < 15; i++) {
    await page.waitForTimeout(400);
    const el = await page.$(targetSel);
    if (!el) {
      prev = null;
      continue;
    }
    const html = await el.evaluate((e) => e.innerHTML).catch(() => null);
    if (html !== null && html === prev) break; // stable across two consecutive reads
    prev = html;
  }
}

function saveProgress(data) {
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(data, null, 1));
}

async function main() {
  const rl = readline.createInterface({ input: stdin, output: stdout });

  console.log("Launching browser (reusing saved i-CROP login session if present)...");
  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    headless: false,
    viewport: { width: 1280, height: 900 },
  });
  const page = context.pages()[0] || (await context.newPage());

  await page.goto(
    "https://nextgenicrop.tkm.co.in/i-CROPV4/(3d72ab69ce424e4bb50e7cec9eb0c27d)/A0/SC3A00001/SC3A00001#_",
    { waitUntil: "domcontentloaded" }
  );

  console.log("\nIf you're not already logged in, log in now.");
  console.log('Then open: menu -> Customer Activity Detail -> select/search a customer -> click "Details".');
  await rl.question("Once the Customer Detail form (with State/District/City/Location dropdowns) is visible, press Enter to continue...");

  await page.waitForSelector(STATE_SEL, { timeout: 10 * 60 * 1000 });

  const result = { minedAt: new Date().toISOString(), states: [] };

  for (const state of STATES) {
    console.log(`\n=== State: ${state.text} ===`);
    await selectAndWaitForChange(page, STATE_SEL, state.value, DISTRICT_SEL);
    const districtOptions = nonBlankOptions(await readOptions(page, DISTRICT_SEL));
    console.log(`  ${districtOptions.length} districts found`);

    const stateEntry = { value: state.value, name: state.text, districts: [] };
    result.states.push(stateEntry);
    saveProgress(result);

    for (const district of districtOptions) {
      console.log(`  -- District: ${district.text}`);
      await selectAndWaitForChange(page, DISTRICT_SEL, district.value, CITY_SEL);
      const cityOptions = nonBlankOptions(await readOptions(page, CITY_SEL));
      console.log(`     ${cityOptions.length} cities found`);

      const districtEntry = { value: district.value, name: district.text, cities: [] };
      stateEntry.districts.push(districtEntry);
      saveProgress(result);

      for (const city of cityOptions) {
        await selectAndWaitForChange(page, CITY_SEL, city.value, LOCATION_SEL);
        const locationOptions = nonBlankOptions(await readOptions(page, LOCATION_SEL));
        console.log(`     -- City: ${city.text} (${locationOptions.length} locations)`);

        districtEntry.cities.push({
          value: city.value,
          name: city.text,
          locations: locationOptions,
        });
        saveProgress(result);
      }
    }
  }

  console.log(`\nDone. Saved to ${OUTPUT_FILE}`);
  await rl.question("Press Enter to close this script (the browser window will stay open)...");
  rl.close();
}

main().catch((err) => {
  console.error("Mining failed:", err);
  process.exit(1);
});
