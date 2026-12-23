/**
 * Polls the CRM for leads queued via its "Push to i-CROP" button (set on
 * /leads/:id by a Sales Officer), then fills (never submits) that lead's
 * Customer Detail fields into i-CROP's New Customer form, using the field
 * ids mined from the Customer Activity Detail > Details form:
 *
 *   Title               select#SC3A10002_TitleList
 *   First Name          #SC3A10002_First
 *   Last Name           #SC3A10002_Last
 *   Mobile              #SC3A10002_Mobile
 *   Customer Category   select#SC3A10002_PrivateList      (0 = Individual, 1 = Institutional)
 *   Subcategory1        select#SC3A10002_CstSubCat1List   (options depend on Category)
 *   Organization Name   #SC3A10002_Name (Institutional only — replaces the First/Last name fields)
 *   Address1/2/3        #SC3A10002_Address1/2/3
 *   State/District/City/Location  select#SC3A10002_StateList / DistrictList / CityList / LocationList
 *     (selected directly by i-CROP's own dropdown value, mined into the CRM's Geo tables —
 *      no text matching needed, and each cascades into the next.)
 *
 * This script clicks the Customer Detail section's Apply (to validate it and reveal the Demand
 * Structure / trade-in fields below it) and, after filling those plus the Activity Memo, Next.
 * It never clicks Register — that's the actual submission, and it's left to you to review and
 * click yourself.
 *
 * Requires an API key from the CRM (Settings -> API Keys -> Create, any source) set as
 * CRM_API_KEY below or via env var, and CRM_BASE_URL pointing at the running CRM.
 *
 * Login and navigation: if ICROP_USER_ID and ICROP_PASSWORD are set (in .env — this repo's
 * .gitignore already excludes it, and they are never printed by this script), the script logs
 * in to i-CROP itself, then for each queued lead clicks "Customer Activity Detail" -> "Details"
 * to open a blank New Customer form before filling it. Leave either one unset to log in and
 * navigate by hand instead, same as before.
 *
 * Usage:
 *   npm install
 *   CRM_BASE_URL=http://localhost:3000 CRM_API_KEY=nck_... npm run fill
 */

const { chromium } = require("playwright");
const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");
const path = require("node:path");

const CRM_BASE_URL = process.env.CRM_BASE_URL || "http://localhost:3000";
const CRM_API_KEY = process.env.CRM_API_KEY || "";
const POLL_INTERVAL_MS = 5000;

const ICROP_USER_ID = process.env.ICROP_USER_ID || "";
const ICROP_PASSWORD = process.env.ICROP_PASSWORD || "";
const AUTO_LOGIN = !!(ICROP_USER_ID && ICROP_PASSWORD);

const ICROP_URL =
  process.env.ICROP_URL ||
  "https://nextgenicrop.tkm.co.in/i-CROPV4/(3d72ab69ce424e4bb50e7cec9eb0c27d)/A0/SC3A00001/SC3A00001#_";

const USER_DATA_DIR = path.join(__dirname, ".user-data");

const SEL = {
  userId: "#stfCd",
  password: "#password",
  loginButton: "#login",
  menuButton: "#_menuBtn",
  menuTopPage: "#FunctionLeftTd_0",
  menuCustomerActivityDetail: "#FunctionLeftTd_2",
  title: "#SC3A10002_TitleList",
  first: "#SC3A10002_First",
  last: "#SC3A10002_Last",
  organizationName: "#SC3A10002_Name",
  mobile: "#SC3A10002_Mobile",
  category: "#SC3A10002_PrivateList",
  subCategory1: "#SC3A10002_CstSubCat1List",
  address1: "#SC3A10002_Address1",
  address2: "#SC3A10002_Address2",
  address3: "#SC3A10002_Address3",
  state: "#SC3A10002_StateList",
  district: "#SC3A10002_DistrictList",
  city: "#SC3A10002_CityList",
  location: "#SC3A10002_LocationList",
  customerApply: "#SC3A10002_apply",
  demandStructure: "#SC3B20009_DemandLocalList",
  tradeInMaker: "#SC3B20009_TradeincarMakerLocalList",
  tradeInModel: "#SC3B20009_TradeincarModelLocalList",
  tradeInMile: "#SC3B20009_TradeincarMile",
  tradeInYear: "#SC3B20009_TradeincarModelYearList",
  activityMemo: "#ActMemo1",
  nextButton: "#Next",
};

// CRM's tradeIn is "Yes" (trading in a vehicle) / "Additional" / "First Time"; i-CROP calls the
// same three options Replacement / Additional / First Time under "Demand Structure".
const DEMAND_STRUCTURE_TEXT = { Yes: "Replacement", Additional: "Additional", "First Time": "First Time" };

/** Clicks the OK button i-CROP's validation dialog can pop up after Apply — a no-op if none appears. */
async function dismissOkDialogIfPresent(page) {
  try {
    const ok = page.getByRole("button", { name: "OK" }).last();
    await ok.waitFor({ state: "visible", timeout: 2000 });
    await ok.click();
  } catch {
    // no dialog — fine
  }
}

/** Logs in to i-CROP using ICROP_USER_ID / ICROP_PASSWORD from .env. Never logs the password. */
async function loginToIcrop(page) {
  console.log(`Logging in to i-CROP as ${ICROP_USER_ID}...`);
  await page.fill(SEL.userId, ICROP_USER_ID);
  await page.fill(SEL.password, ICROP_PASSWORD);
  await page.click(SEL.loginButton);
  await page.waitForSelector(SEL.userId, { state: "detached", timeout: 15000 }).catch(() => {});
}

/**
 * Clicks the hamburger (#_menuBtn) to open the slide-out nav panel, then clicks the nav item
 * at the given stable id (e.g. SEL.menuTopPage, SEL.menuCustomerActivityDetail). Retries since
 * the panel's open/slide animation can occasionally eat the first click.
 */
async function clickMenuItem(page, itemSelector) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await page.locator(SEL.menuButton).last().click({ force: true });
    const item = page.locator(itemSelector).last();
    try {
      await item.waitFor({ state: "visible", timeout: SETTLE_TIMEOUT_MS });
      await item.click();
      return;
    } catch (err) {
      if (attempt === 3) throw err;
      await page.waitForTimeout(500);
    }
  }
}

/** Clicks the menu button, then "i-CROP Top Page", to reset to a clean state. */
async function goToTopPage(page) {
  await clickMenuItem(page, SEL.menuTopPage);
  await page.waitForTimeout(1000); // let the panel finish closing / the page finish navigating
}

/**
 * Opens a blank New Customer form: go to the Top Page, click the menu button then
 * "Customer Activity Detail", then the first "Details" button.
 */
async function openNewCustomerForm(page) {
  await goToTopPage(page);
  await clickMenuItem(page, SEL.menuCustomerActivityDetail);
  await page.waitForFunction(
    () => Array.from(document.querySelectorAll('input[type="button"], input[type="submit"]')).some((b) => b.value?.trim() === "Details"),
    { timeout: SETTLE_TIMEOUT_MS },
  );
  const detailsButtons = page.locator('input[value="Details"]');
  await detailsButtons.first().click();
  await page.waitForSelector(SEL.first, { timeout: SETTLE_TIMEOUT_MS });
}

const CATEGORY_VALUE = { Individual: "0", Institutional: "1" };
const SETTLE_TIMEOUT_MS = 8000;

async function fetchNextLead() {
  const res = await fetch(`${CRM_BASE_URL}/api/icrop/next`, { headers: { "x-api-key": CRM_API_KEY } });
  if (!res.ok) throw new Error(`CRM returned ${res.status} fetching next lead`);
  return res.json();
}

async function ackLead(id) {
  const res = await fetch(`${CRM_BASE_URL}/api/icrop/${id}/ack`, { method: "POST", headers: { "x-api-key": CRM_API_KEY } });
  if (!res.ok) throw new Error(`CRM returned ${res.status} acknowledging lead ${id}`);
}

/** Waits for a dependent <select> to re-attach and stop changing, after the cascade it fires. */
async function selectAndWaitForChange(page, sourceSel, value, targetSel) {
  await page.selectOption(sourceSel, value);
  await page.waitForFunction((sel) => !!document.querySelector(sel), targetSel, { timeout: SETTLE_TIMEOUT_MS }).catch(() => {});
  let prev = null;
  for (let i = 0; i < 15; i++) {
    await page.waitForTimeout(400);
    const el = await page.$(targetSel);
    if (!el) { prev = null; continue; }
    const html = await el.evaluate((e) => e.innerHTML).catch(() => null);
    if (html !== null && html === prev) break;
    prev = html;
  }
}

async function selectByVisibleText(page, selector, text) {
  if (!text) return false;
  const matched = await page.$eval(
    selector,
    (el, wanted) => {
      const opt = Array.from(el.options).find((o) => o.text.trim().toLowerCase() === wanted.toLowerCase());
      return opt ? opt.value : null;
    },
    text,
  );
  if (matched === null) return false;
  await page.selectOption(selector, matched);
  return true;
}

async function fillValueIfPresent(page, selector, value) {
  if (!value) return;
  await page.fill(selector, value);
}

async function fillLead(page, lead) {
  console.log(`\nFilling ${lead.leadNo} — ${lead.firstName} ${lead.lastName ?? ""}`.trim());

  if (lead.title) {
    const ok = await selectByVisibleText(page, SEL.title, lead.title);
    if (!ok) console.log(`  (Title "${lead.title}" not found in i-CROP's list — left blank)`);
  }
  await fillValueIfPresent(page, SEL.mobile, lead.mobile);

  if (lead.customerCategory && CATEGORY_VALUE[lead.customerCategory]) {
    await selectAndWaitForChange(page, SEL.category, CATEGORY_VALUE[lead.customerCategory], SEL.subCategory1);
    if (lead.customerSubCategory1) {
      const ok = await selectByVisibleText(page, SEL.subCategory1, lead.customerSubCategory1);
      if (!ok) console.log(`  (Subcategory "${lead.customerSubCategory1}" not found — left blank)`);
    }
  }

  if (lead.customerCategory === "Institutional") {
    await fillValueIfPresent(page, SEL.organizationName, lead.organizationName);
  } else {
    await fillValueIfPresent(page, SEL.first, lead.firstName);
    await fillValueIfPresent(page, SEL.last, lead.lastName);
  }

  await fillValueIfPresent(page, SEL.address1, lead.address1);
  await fillValueIfPresent(page, SEL.address2, lead.address2);
  await fillValueIfPresent(page, SEL.address3, lead.address3);

  if (lead.state?.icropValue) {
    await selectAndWaitForChange(page, SEL.state, lead.state.icropValue, SEL.district);
    if (lead.district?.icropValue) {
      await selectAndWaitForChange(page, SEL.district, lead.district.icropValue, SEL.city);
      if (lead.city?.icropValue) {
        await selectAndWaitForChange(page, SEL.city, lead.city.icropValue, SEL.location);
        if (lead.location?.icropValue) {
          await page.selectOption(SEL.location, lead.location.icropValue).catch(() => {
            console.log("  (Location value not found in i-CROP's current list — left blank)");
          });
        }
      }
    }
  }

  // Apply validates the Customer Detail section and reveals the Demand Structure section below
  // it — it's a per-section check, not a submission, so i-CROP needs it before we can go on.
  await page.click(SEL.customerApply);
  await dismissOkDialogIfPresent(page);

  const demandText = lead.tradeIn && DEMAND_STRUCTURE_TEXT[lead.tradeIn];
  if (demandText) {
    const ok = await selectByVisibleText(page, SEL.demandStructure, demandText);
    if (!ok) console.log(`  (Demand structure "${demandText}" not found — left blank)`);

    if (lead.tradeIn === "Yes") {
      if (lead.tradeInMake) {
        const makeOk = await selectByVisibleText(page, SEL.tradeInMaker, lead.tradeInMake);
        if (!makeOk) {
          console.log(`  (Trade-in make "${lead.tradeInMake}" not found — left blank)`);
        } else if (lead.tradeInModel) {
          await page.waitForTimeout(500); // let the dependent Model list populate
          const modelOk = await selectByVisibleText(page, SEL.tradeInModel, lead.tradeInModel);
          if (!modelOk) console.log(`  (Trade-in model "${lead.tradeInModel}" not found — left blank)`);
        }
      }
      if (lead.tradeInKm) await fillValueIfPresent(page, SEL.tradeInMile, String(lead.tradeInKm));
      if (lead.tradeInYear) {
        await page.selectOption(SEL.tradeInYear, String(lead.tradeInYear)).catch(() => {
          console.log(`  (Trade-in year ${lead.tradeInYear} not found — left blank)`);
        });
      }
    }
  }

  await page.fill(SEL.activityMemo, lead.lastRemarks || `Enquiry for ${lead.leadNo}`);
  await page.click(SEL.nextButton);

  console.log('  Done through "Next". Nothing registered — review the form, then click Register yourself if correct.');
}

async function main() {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  if (!CRM_API_KEY) {
    console.error("Set CRM_API_KEY (an API key from the CRM's Settings -> API Keys page) before running this script.");
    process.exit(1);
  }

  console.log("Launching browser (your i-CROP login session is saved locally in .user-data)...");
  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    headless: false,
    viewport: { width: 1280, height: 900 },
  });
  const page = context.pages()[0] || (await context.newPage());
  await page.goto(ICROP_URL, { waitUntil: "domcontentloaded" });

  if (AUTO_LOGIN && (await page.$(SEL.userId))) {
    await loginToIcrop(page);
  } else {
    console.log("\nLog in to i-CROP if needed, then come back here.");
    await rl.question("Press Enter once you're logged in to start watching the CRM for queued leads...\n");
  }

  console.log(`\nWatching ${CRM_BASE_URL}/api/icrop/next every ${POLL_INTERVAL_MS / 1000}s for leads queued with "Push to i-CROP"...`);
  console.log("(Ctrl+C to stop.)");

  for (;;) {
    let lead;
    try {
      lead = await fetchNextLead();
    } catch (err) {
      console.error("Error polling CRM:", err.message);
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      continue;
    }

    if (!lead) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      continue;
    }

    console.log(`\n=== Queued: ${lead.leadNo} — ${lead.firstName} ${lead.lastName ?? ""} · ${lead.mobile} ===`);

    try {
      await openNewCustomerForm(page);
    } catch (err) {
      console.error("  Could not open the New Customer form automatically:", err.message);
      await rl.question(
        "In i-CROP: menu -> Customer Activity Detail -> click \"Details\".\n" +
        "Once the New Customer Information form is visible, press Enter to fill it...\n",
      );
      await page.waitForSelector(SEL.first, { timeout: 10 * 60 * 1000 });
    }

    await fillLead(page, lead);

    try {
      await ackLead(lead.id);
      console.log(`  Acknowledged ${lead.leadNo} back to the CRM.`);
    } catch (err) {
      console.error("  Failed to acknowledge to CRM:", err.message);
    }

    console.log("  Pausing 10s for a last look before returning to the menu...");
    await page.waitForTimeout(10000);

    try {
      await goToTopPage(page);
    } catch (err) {
      console.error("  Could not return to the Top Page:", err.message);
    }
  }
}

main().catch((err) => {
  console.error("Automation failed:", err);
  process.exit(1);
});
