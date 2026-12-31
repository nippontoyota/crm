# i-CROP Batch Upload API & Automation Flow (Complete Reference)

This document covers the **complete contract and flow** for uploading CRM leads to i-CROP via the batch automation worker: admin upload endpoint, worker claim endpoint, per-lead result webhook, full JSON payload structures, field rules, end-to-end sequence, worker pseudocode, and retry/state rules.

---

## 1. Big Picture

There are **3 actors**:

1. **Admin (CRM UI)** — selects leads on **Dashboard → Upload to i-CROP** and clicks **Upload to i-CROP**. The CRM creates **one batch job** containing all eligible leads (which can span multiple branches and Sales Officers).
2. **Automation Worker (external script)** — polls the CRM over HTTPS, claims **one batch at a time**, logs in to i-CROP **once per Sales Officer (SO)**, uploads that SO's leads, logs out, moves to the next SO, and reports the result of **each lead individually** back to the CRM.
3. **CRM Database** — tracks batch state and per-lead status in `IcropBatch` and `IcropLog`, and stamps `Lead.icropFilledAt` **only for leads reported `SUCCESS`**.

### Configuration (environment variables)

Set separate random secrets in the CRM `.env` and in the worker's secret store. Keep these tokens server-side and out of request logs.

| Variable | Used for | Who sends it |
|---|---|---|
| `ICROP_API_TOKEN` | Authorizes batch claims (`POST /api/icrop/next`) | Worker sends `Authorization: Bearer <ICROP_API_TOKEN>` |
| `ICROP_WEBHOOK_TOKEN` | Authorizes per-lead result callbacks (`POST /api/icrop/webhook`) | Worker sends `Authorization: Bearer <ICROP_WEBHOOK_TOKEN>` |

### Database prerequisite

On an existing database that does not yet have batch jobs, apply the manual migration before using the endpoints, then regenerate Prisma Client and restart the app:

```bash
psql "$DATABASE_URL_UNPOOLED" -f prisma/manual-sql/add-icrop-batches.sql
npx prisma generate
```

If `IcropLog` itself is not present yet, apply `prisma/manual-sql/add-icrop-logs.sql` first, then `add-icrop-batches.sql`.

---

## 2. API Endpoints (Complete List)

### 2.1 Create Batch — `POST /api/icrop/upload-batch`

- **Purpose:** Admin action — create **one batch** containing multiple selected leads (grouped by SO when claimed).
- **Called by:** Admin browser (Upload to i-CROP page), or any client with an **ADMIN session cookie**.
- **Auth:** CRM logged-in session cookie (`assertRole("ADMIN")`) — **not** a Bearer token.
- **Headers:** `Content-Type: application/json` (+ session cookie when called from a script).
- **Request body:**

  ```json
  { "leadIds": [213, 394, 395] }
  ```

  - `leadIds`: array of positive integers, **1 to 100** IDs (duplicates are removed automatically).

- **Which leads are accepted into the batch:**
  Leads that fail any check below are **skipped without blocking the other leads** and appear in `results` with `"success": false` and an `error` message:
  - Lead exists in the database.
  - Not already uploaded (`icropFilledAt` is `null`).
  - Lead status is `QUALIFIED` or `PENDING`.
  - Lead has an assigned Sales Officer (`salesOfficerId`).
  - That SO has both i-CROP login ID and password configured (`User.icropId` and `User.icropPassword`).
  - Lead is not already actively queued or processing (`activeLeadId` free, not stuck in a `QUEUED`/recent `PROCESSING` job).

- **What the CRM does on valid leads:**
  - Creates **one `IcropBatch` row** (`id` = batch `jobId`).
  - Creates **one `IcropLog` row per accepted lead**, linked via `batchId` (`status = "QUEUED"`, `activeLeadId = leadId`).
  - Sets `Lead.icropPushRequestedAt = now` and `Lead.icropFilledAt = null` on accepted leads.
  - **[TEST ONLY — temporary]** Prints the full batch JSON payload to the server terminal between `================ [i-CROP TEST PAYLOAD] ================` markers, **without** claiming or changing statuses.

- **Success response — `200 OK`:**

  ```json
  {
    "success": true,
    "batchId": "9b2f6c40-3a1d-4e2b-9c11-2f4a6b8c0d11",
    "total": 3,
    "succeeded": 2,
    "failed": 1,
    "results": [
      {
        "leadId": 394,
        "leadNo": "L-00394",
        "name": "Noel Kurup",
        "phone": "9595044654",
        "branch": "Kalamaserry",
        "teamLeader": "TL Name",
        "salesOfficer": "Amal Saj",
        "model": "FORTUNER",
        "success": true,
        "enqueued": true,
        "jobId": "47c9c15d-805d-42dc-a2af-8bc19ced03eb",
        "message": "Enqueued for i-CROP automation"
      },
      {
        "leadId": 213,
        "leadNo": "L-00213",
        "name": "Lakshmi Menon",
        "phone": "9632942110",
        "branch": null,
        "teamLeader": null,
        "salesOfficer": null,
        "model": "GLANZA",
        "success": false,
        "error": "No Sales Officer assigned — cannot sign in to i-CROP"
      }
    ]
  }
  ```

  - `batchId` is `null` if every selected lead was skipped/already queued.
  - Per-lead `jobId` in `results[]` is the `IcropLog.id` (the same per-lead `jobId` the worker will receive in the claim payload).

- **Error responses:**
  - `400` — `{ "error": "leadIds array is required" }` or `{ "error": "Maximum 100 leads per batch upload" }`.
  - `500` — `{ "error": "Failed to process batch upload" }` (e.g. DB error or missing migration table).

---

### 2.2 Claim Next Batch — `POST /api/icrop/next`

- **Purpose:** Worker claims **one whole batch** for processing.
- **Called by:** Automation worker.
- **Auth:** `Authorization: Bearer $ICROP_API_TOKEN`
- **Request body:** **None** (send an empty body).

  ```bash
  curl --fail-with-body -X POST "$CRM_URL/api/icrop/next" \
    -H "Authorization: Bearer $ICROP_API_TOKEN"
  ```

- **What happens on claim:**
  - Selects the oldest batch that still has `QUEUED` leads.
  - Atomically locks that batch row (`FOR UPDATE SKIP LOCKED`) and changes **all its `QUEUED` logs to `PROCESSING`** with `startedAt = now`.
  - **Concurrency guarantee:** Two workers calling at the same time never receive the same batch.
  - Response header: `Cache-Control: no-store`.

- **Responses:**
  - `200 OK` with body **`null`** → queue is empty. Worker should sleep (e.g. 5–15 seconds) and poll again.
  - `200 OK` with **batch JSON envelope** (see [Section 3](#3-api-structure-claim-payload-json)).
  - `401 Unauthorized` → `{ "error": "Unauthorized" }` (missing or wrong `ICROP_API_TOKEN`).

- **Legacy fallback (pre-batch rows):**
  If no batch jobs are queued, but old `IcropLog` rows without a `batchId` (`batchId IS NULL`, `status = "QUEUED"`) exist, the endpoint claims up to 100 of them together and returns them in the **same batch JSON shape** with a one-off top-level `jobId`. Their lead-level `jobId` values are still their real `IcropLog.id` values, so per-lead webhooks work unchanged.

---

### 2.3 Report Per-Lead Result — `POST /api/icrop/webhook`

- **Purpose:** Report the outcome of **one specific lead** in a claimed batch. Send **one callback per lead**.
- **Called by:** Automation worker.
- **Auth:** `Authorization: Bearer $ICROP_WEBHOOK_TOKEN` and `Content-Type: application/json`.
- **Request body (strict — extra keys are rejected):**

  ```json
  {
    "jobId": "47c9c15d-805d-42dc-a2af-8bc19ced03eb",
    "leadId": 394,
    "status": "SUCCESS",
    "reference": "IC-12345",
    "message": "optional diagnostic"
  }
  ```

  | Field | Type | Required | Rules |
  |---|---|---|---|
  | `jobId` | string (UUID) | Yes | **Lead-level** `jobId` from `groups[].leads[].jobId` (`IcropLog.id`). **Never** use the top-level batch `jobId`. |
  | `leadId` | integer | Yes | Numeric `leadId` from `groups[].leads[].leadId` (1 to 2147483647). Must belong to that `jobId`. |
  | `status` | string | Yes | Only `"SUCCESS"` or `"FAILED"`. |
  | `reference` | string | No | Trimmed, 1–150 characters (e.g. i-CROP reference ID). Do not include customer data or passwords. |
  | `message` | string | No | Trimmed, 1–1000 characters (e.g. failure reason). Do not include customer data or passwords. |

  Any additional property in the body fails validation with `400` (Zod `.strict()`).

- **What the CRM does on a valid callback:**
  - Updates that **one** `IcropLog` row (`id = jobId`, `leadId`, currently `PROCESSING` with `activeLeadId = leadId`) to `status`, `reference`, `message`, `finishedAt = now`, and clears `activeLeadId` to `null`.
  - If `status == "SUCCESS"`: sets `Lead.icropFilledAt = now`.
  - If `status == "FAILED"`: sets `Lead.icropFilledAt = null` (lead stays eligible for retry).
  - Revalidates CRM lead views/caches.

- **Responses & worker retry rules:**

  | HTTP | Body / Meaning | Worker action |
  |---|---|---|
  | `200` | `{ "ok": true, "jobId": "...", "status": "SUCCESS" }` — stored. Identical retry of an already-stored result also returns `200` (idempotent). | Continue to next lead |
  | `400` | `{ "error": "Invalid callback", "issues": [...] }` — invalid UUID, extra fields, bad status, length limits, etc. | Fix payload; do **not** blind-retry |
  | `401` | `{ "error": "Unauthorized" }` — missing/wrong `ICROP_WEBHOOK_TOKEN` | Fix token; do **not** blind-retry |
  | `404` | `{ "error": "Unknown job or lead" }` — unknown `jobId`, or `leadId` does not match `jobId` | Verify IDs; investigate |
  | `409` | `{ "error": "Conflicting job state" }` — conflicting result (e.g. `SUCCESS` after `FAILED`) or stale callback for an `EXPIRED` attempt | Investigate; lead may have been re-queued |

  - **Network errors / timeouts / 5xx:** retry the **exact same body** with exponential backoff (e.g. 2s, 4s, 8s...).

  Example with curl:

  ```bash
  curl --fail-with-body "$CRM_URL/api/icrop/webhook" \
    -H "Authorization: Bearer $ICROP_WEBHOOK_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"jobId":"47c9c15d-805d-42dc-a2af-8bc19ced03eb","leadId":394,"status":"SUCCESS","reference":"IC-12345"}'
  ```

---

### 2.4 Retired Endpoint — `POST /api/icrop/[id]/ack`

- Always returns **`410 Gone`** with:
  ```json
  { "error": "Use POST /api/icrop/webhook with jobId and leadId" }
  ```
- Do **not** use lead-ID-only acknowledgements. A lead ID alone cannot distinguish a stale callback from a newer attempt.

---

## 3. API Structure (Claim Payload JSON)

### 3.1 Envelope & the Two Different `jobId` Values

This is the most important rule in the contract:

```text
BatchPayload
├── jobId: string            <-- BATCH id (IcropBatch.id). For tracking/logging ONLY. NEVER send to webhook.
├── date: string             <-- "YYYY-MM-DD" (UTC date of batch creation)
├── timestamp: string        <-- ISO 8601 UTC timestamp of batch creation
└── groups: BatchGroup[]     <-- One group per Sales Officer (login identity), sorted by SO name then so_id
    ├── branch_id: string | null
    ├── branch_name: string | null
    ├── so_id: string | null
    ├── so_name: string | null
    ├── icrop_login_id: string | null       <-- SO's i-CROP username (User.icropId)
    ├── icrop_login_password: string | null <-- SO's i-CROP password (User.icropPassword)
    └── leads: BatchLead[]   <-- Leads for this SO, ordered by queuedAt then per-lead jobId
        ├── jobId: string    <-- PER-LEAD id (IcropLog.id). SEND THIS to /api/icrop/webhook.
        ├── leadId: number   <-- Numeric lead id. SEND THIS to /api/icrop/webhook.
        └── ... (all i-CROP form fields below)
```

### 3.2 Full JSON Example

```json
{
  "jobId": "9b2f6c40-3a1d-4e2b-9c11-2f4a6b8c0d11",
  "date": "2026-12-31",
  "timestamp": "2026-12-31T10:15:00.000Z",
  "groups": [
    {
      "branch_id": "cmxa7chy10000id083h0gsi33",
      "branch_name": "Kalamaserry",
      "so_id": "cmy8i2ap00009ht9gy250rdx8",
      "so_name": "Amal Saj",
      "icrop_login_id": "1703888@GR034",
      "icrop_login_password": "SO_PASSWORD",
      "leads": [
        {
          "jobId": "47c9c15d-805d-42dc-a2af-8bc19ced03eb",
          "leadId": 394,
          "leadNo": "L-00394",
          "customerCategory": "Individual",
          "firstName": "Noel",
          "middleName": null,
          "lastName": "Kurup",
          "title": "Mr.",
          "mobile": "9595044654",
          "customerSubCategory1": null,
          "organizationName": null,
          "address1": "Address line 1",
          "address2": "Address line 2",
          "address3": "Area",
          "state": { "icropValue": "21", "name": "Kerala" },
          "district": { "icropValue": "101", "name": "Ernakulam" },
          "city": { "icropValue": "1001", "name": "Kalamaserry" },
          "location": { "icropValue": "10001", "name": "Kalamaserry" },
          "gender": null,
          "demandCode": "2_1",
          "demandStructure": "Replacement",
          "tradeIn": "Yes",
          "tradeInMake": "10",
          "tradeInModel": "*000065",
          "tradeInKm": 15000,
          "tradeInYear": 2020,
          "tradeInOwnership": "1",
          "icropMemo": "Requested a test drive",
          "icropStatus": "21",
          "icropCategory": "1",
          "icropSource": "107",
          "icropSubSource": "1",
          "icropContact": "33",
          "icropNext": "42",
          "model": "FORTUNER",
          "variant": "2WD MT - Leader Edition"
        }
      ]
    }
  ]
}
```

### 3.3 Complete Lead Field Reference & Rules

| Field | Type | Source / Meaning & automation rule |
|---|---|---|
| `jobId` | `string` (UUID) | Per-lead `IcropLog.id`. Use as `jobId` in the webhook callback. |
| `leadId` | `number` (int) | Numeric `Lead.id`. Use as `leadId` in the webhook callback. |
| `leadNo` | `string` | Human-readable lead number, e.g. `"L-00394"`. For logging only. |
| `customerCategory` | `string \| null` | i-CROP Customer Category value/label saved on lead. |
| `firstName` | `string \| null` | `Lead.firstName`, fallback to first word of `Lead.name`. |
| `middleName` | `null` | Always `null` today (not collected on Lead). |
| `lastName` | `string \| null` | `Lead.lastName`, fallback to remaining words of `Lead.name`. |
| `title` | `string \| null` | Salutation (e.g. `"Mr."`). |
| `mobile` | `string` | Customer phone number (`Lead.phone`). |
| `customerSubCategory1` | `string \| null` | Customer sub-category 1 saved on lead. |
| `organizationName` | `string \| null` | Organization name (for non-individual categories). |
| `address1` / `address2` / `address3` | `string \| null` | Customer address lines. |
| `state` | `{ icropValue, name } \| null` | Select in i-CROP using **`state.icropValue`**, not `name`. |
| `district` | `{ icropValue, name } \| null` | Select using **`district.icropValue`**. |
| `city` | `{ icropValue, name } \| null` | Select using **`city.icropValue`**. |
| `location` | `{ icropValue, name } \| null` | Select using **`location.icropValue`**. |
| `gender` | `null` | Always `null` today (not collected on Lead). |
| `demandCode` | `string \| null` | Derived code: `"0_0"`, `"1_0"`, `"2_1"` (see table below). |
| `demandStructure` | `string \| null` | `"First Time"`, `"Additional"`, or `"Replacement"`. |
| `tradeIn` | `string \| null` | Raw trade-in value on lead (e.g. `"Yes"`). |
| `tradeInMake` | `string \| null` | i-CROP make option code (string), for Replacement. |
| `tradeInModel` | `string \| null` | i-CROP model option code (string, e.g. `"*000065"`), for Replacement. |
| `tradeInKm` | `number \| null` | Kilometres as a **number** (e.g. `15000`), not string. |
| `tradeInYear` | `number \| null` | Year as a **number** (e.g. `2020`), not string. |
| `tradeInOwnership` | `string \| null` | Ownership option code. |
| `icropMemo` | `string \| null` | Activity Memo text. |
| `icropStatus` | `"21"` | Always the string **`"21"`** (Continue in the i-CROP activity result form). |
| `icropCategory` | `string \| null` | Follow-up Category i-CROP option code. |
| `icropSource` | `string \| null` | Mode/Source i-CROP option code (from synced i-CROP catalog). |
| `icropSubSource` | `string \| null` | Sub-source i-CROP option code under that Source. |
| `icropContact` | `string \| null` | Contact Method i-CROP option code. |
| `icropNext` | `string \| null` | Next Action i-CROP option code. |
| `model` | `string \| null` | CRM car model **display name** (e.g. `"FORTUNER"`), **not** an i-CROP code. |
| `variant` | `string \| null` | CRM variant **display name** (e.g. `"2WD MT - Leader Edition"`). |

**Demand code mapping** (derived from `tradeIn`):

| `tradeIn` on Lead | `demandStructure` | `demandCode` |
|---|---|---|
| `"First Time"` | `"First Time"` | `"0_0"` |
| `"Additional"` | `"Additional"` | `"1_0"` |
| `"Yes"` | `"Replacement"` | `"2_1"` |
| `null` / other | `null` / raw value | `null` |

**General field rules for the automation:**
- Preserve i-CROP option codes (`icropCategory`, `icropSource`, `icropSubSource`, `icropContact`, `icropNext`, `tradeInMake`, `tradeInModel`, `tradeInOwnership`) **exactly as strings**.
- Only Replacement (`demandCode = "2_1"`) uses vehicle details (`tradeInMake`, `tradeInModel`, `tradeInYear`, `tradeInKm`, `tradeInOwnership`).
- `model` and `variant` are display names — if the i-CROP form requires option codes for model/variant, map them in the worker or report `FAILED` with `message` explaining the missing mapping.
- Older/incomplete leads can contain `null` or free-text values. If a required i-CROP field is missing/mismatched or `gender` is required by i-CROP, report `FAILED` **for that lead only** and continue with the rest of the batch.

---

## 4. Complete Automation Flow (End-to-End)

### 4.1 Sequence Diagram

```text
Admin Browser          CRM (Next.js + Postgres)              Automation Worker              i-CROP Web
     |                         |                                    |                            |
     | 1. Select leads &       |                                    |                            |
     |    click "Upload       |                                    |                            |
     |    to i-CROP"          |                                    |                            |
     |------------------------>| POST /api/icrop/upload-batch       |                            |
     |                         | { leadIds }                       |                            |
     |                         | - validate leads & SO creds       |                            |
     |                         | - INSERT IcropBatch (1 row)       |                            |
     |                         | - INSERT IcropLog per lead        |                            |
     |                         |   (status=QUEUED)                 |                            |
     |                         | - print JSON in server terminal   |                            |
     |                         |   (TEST ONLY)                     |                            |
     | <-----------------------| { batchId, results, ... }         |                            |
     |                         |                                    |                            |
     |                         | <-------- POST /api/icrop/next -----| 2. Poll until non-null     |
     |                         |    Authorization: Bearer API_TOKEN |    (empty body)            |
     |                         | - lock 1 batch (SKIP LOCKED)      |                            |
     |                         | - logs -> PROCESSING              |                            |
     |                         |--------- { jobId, groups[], ... } ->| 3. Persist batch & per-lead|
     |                         |                                    |    jobIds                  |
     |                         |                                    |                            |
     |                         |                                    | for each SO group:         |
     |                         |                                    | 4. Login with              |
     |                         |                                    |    icrop_login_id/pass ---->|
     |                         |                                    |                            |
     |                         |                                    | 5. For each lead in group: |
     |                         |                                    |    fill form (codes,       |
     |                         |                                    |    icropValue, status 21)  |
     |                         |                                    |    & submit -------------->|
     |                         |                                    |                            |
     |                         | <----- POST /api/icrop/webhook ------| 6. Per-lead report:        |
     |                         |    Bearer WEBHOOK_TOKEN            |    { jobId: lead.jobId,    |
     |                         | - update this IcropLog only       |      leadId, status, ref } |
     |                         | - if SUCCESS: Lead.icropFilledAt  |                            |
     |                         |--------- 200 { ok: true, ... } ---->|                            |
     |                         |                                    | (continue next lead)       |
     |                         |                                    |                            |
     |                         |                                    | 7. Logout i-CROP --------->|
     |                         |                                    |    -> next SO group        |
     |                         |                                    |                            |
     | 8. View lead / Upload   |                                    |                            |
     |    page (uploaded leads |                                    |                            |
     |    disappear from list) |                                    |                            |
     |                         |                                    | 9. Next batch: poll next   |
```

### 4.2 Step-by-Step Breakdown

1. **Pre-requisite data setup in CRM:**
   - Sales Officer users must have their i-CROP login ID and password saved (`Users → Edit details`).
   - Leads should ideally have qualification data filled (customer category, address + geo `icropValue`, `tradeIn`, model/variant) and i-CROP Activity Result fields (`icropMemo`, `icropCategory`, `icropSource`/`icropSubSource`, `icropContact`, `icropNext`) set.
2. **Admin queues batch:**
   - Admin opens **Dashboard → Upload to i-CROP** (lists `QUALIFIED`/`PENDING` leads where `icropFilledAt` is null), checks leads (can span multiple branches and SOs), and clicks **Upload to i-CROP**.
   - UI sends `POST /api/icrop/upload-batch` with `{ leadIds }`.
   - CRM creates **one `IcropBatch`** and per-lead `IcropLog` (`QUEUED`) rows. UI shows batch id and how many leads were enqueued vs skipped.
3. **Worker claims one batch:**
   - Worker loops polling `POST /api/icrop/next` (Bearer `ICROP_API_TOKEN`).
   - Receives `{ jobId, date, timestamp, groups }`. Immediately persist the batch ID and **each lead's `jobId` + `leadId`** before touching i-CROP, so a crash/restart can reconcile results.
4. **Per-SO login → upload → logout loop:**
   - For each `group` in `batch.groups`:
     - Log in to i-CROP using `group.icrop_login_id` and `group.icrop_login_password`.
     - For each `lead` in `group.leads`:
       - Fill the Activity Result / Lead form using `lead`'s fields (geo via `icropValue`, option codes as strings, `icropStatus` `"21"`).
       - Submit and verify completion in i-CROP.
       - Immediately call `POST /api/icrop/webhook` with that lead's own `jobId` and `leadId`, `status` (`SUCCESS` or `FAILED`), and optional `reference`/`message`. (Reporting per lead as you go — rather than only at the end — minimizes lost status if the worker crashes.)
     - Log out of i-CROP cleanly before processing the next group.
5. **CRM updates per-lead state:**
   - Each `SUCCESS` webhook stamps `Lead.icropFilledAt` and removes the lead from the Upload to i-CROP ready list.
   - Each `FAILED` webhook clears `icropFilledAt` and leaves the lead eligible for retry.

### 4.3 Worker Pseudocode (Reference Implementation)

```python
import time
import requests

CRM_URL = "https://your-crm-domain"
API_HEADERS = {"Authorization": f"Bearer {ICROP_API_TOKEN}"}
HOOK_HEADERS = {"Authorization": f"Bearer {ICROP_WEBHOOK_TOKEN}"}

def claim_batch():
    r = requests.post(f"{CRM_URL}/api/icrop/next", headers=API_HEADERS, timeout=30)
    if r.status_code == 401:
        raise RuntimeError("Invalid ICROP_API_TOKEN")
    r.raise_for_status()
    return r.json()  # dict for a batch, or None when queue is empty

def report_lead(lead, status, reference=None, message=None):
    body = {
        "jobId": lead["jobId"],   # per-lead IcropLog.id -- NEVER batch["jobId"]
        "leadId": lead["leadId"],
        "status": status,         # "SUCCESS" or "FAILED"
    }
    if reference:
        body["reference"] = str(reference)[:150]
    if message:
        body["message"] = str(message)[:1000]

    for attempt in range(5):
        try:
            r = requests.post(f"{CRM_URL}/api/icrop/webhook", headers=HOOK_HEADERS, json=body, timeout=30)
            if r.status_code == 200:
                return True
            if r.status_code in (400, 401, 404, 409):
                # Non-retryable client/contract/state error
                print(f"Webhook rejected ({r.status_code}) for lead {lead['leadId']}: {r.text}")
                return False
        except requests.RequestException as e:
            print(f"Webhook network error: {e}")
        time.sleep(2 ** attempt)
    return False

def run_worker():
    while True:
        batch = claim_batch()
        if batch is None:
            time.sleep(10)
            continue

        print(f"Processing batch {batch['jobId']} ({len(batch['groups'])} SO groups)")
        for group in batch["groups"]:
            try:
                icrop_login(group["icrop_login_id"], group["icrop_login_password"])
            except Exception as e:
                for lead in group["leads"]:
                    report_lead(lead, "FAILED", message=f"SO i-CROP login failed: {e}")
                continue

            try:
                for lead in group["leads"]:
                    try:
                        ref = upload_lead_to_icrop(lead)  # returns i-CROP reference id
                        report_lead(lead, "SUCCESS", reference=ref)
                    except Exception as e:
                        report_lead(lead, "FAILED", message=str(e))
            finally:
                icrop_logout()  # always logout before the next SO group
```

### 4.4 State Transitions & Retry Rules

| Event | `IcropLog.status` | `IcropLog.activeLeadId` | `Lead.icropFilledAt` | Can be selected on Upload page again? |
|---|---|---|---|---|
| Admin clicks Upload | `QUEUED` | `leadId` | `null` | No (skipped as already queued) |
| Worker claims batch (`/next`) | `PROCESSING` | `leadId` | `null` | No (skipped while active) |
| Webhook `SUCCESS` | `SUCCESS` | `null` | `now` (timestamp) | No ("Already uploaded to i-CROP") |
| Webhook `FAILED` | `FAILED` | `null` | `null` | **Yes — immediately** (goes into a new batch) |
| Admin re-queues a `PROCESSING` job stuck **> 30 min** | old row → `EXPIRED`; **new row → `QUEUED`** | new row gets `leadId` | `null` | Yes (press Upload again after 30 min) |

**Operational notes:**
- **Partial success is fully supported.** SO #1's leads can all succeed while SO #2's leads fail — each lead is updated independently.
- **Worker crash mid-batch:** leads already reported keep their results. Unreported leads remain `PROCESSING` until manually re-queued by an admin (allowed after 30 minutes).
- **Preventing duplicates in i-CROP after a timeout/crash:** before re-queuing an interrupted lead, check i-CROP for existing registration and stop the old worker process. Re-queuing marks the previous unfinished attempt `EXPIRED`; any late callback for that old `jobId` returns `409` and **cannot** overwrite the new attempt.
- **Reviewing attempts in CRM:** open the lead detail page to see its i-CROP automation log rows (queue time, start time, finish time, status, reference/message).

---

## 5. Test & Debugging Helpers

1. **Terminal print on button click (test-only):**
   Pressing **Upload to i-CROP** prints the exact batch JSON into the terminal running `npm run dev` (between `================ [i-CROP TEST PAYLOAD] ================` markers). This is read-only on the batch — jobs stay `QUEUED` so a worker can still claim them.
   *(Remove the `// TEST ONLY` block in `src/app/api/icrop/upload-batch/route.ts` when testing is finished.)*

2. **Print latest upload JSON from CLI (does not claim the batch):**
   ```bash
   npx tsx --env-file=.env scripts/print-latest-icrop-json.ts
   ```
   Prints pure JSON to stdout (info line on stderr). Once batches exist it prints the newest batch's exact worker payload; otherwise it maps the most recent `IcropLog` upload attempts into the batch JSON format.

3. **Manual claim + webhook smoke test with curl:**
   ```bash
   # 1. Claim one batch (marks its leads PROCESSING!)
   curl --fail-with-body -X POST "$CRM_URL/api/icrop/next" \
     -H "Authorization: Bearer $ICROP_API_TOKEN"

   # 2. Send result for ONE lead using groups[].leads[].jobId and leadId
   curl --fail-with-body "$CRM_URL/api/icrop/webhook" \
     -H "Authorization: Bearer $ICROP_WEBHOOK_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"jobId":"<lead.jobId>","leadId":123,"status":"SUCCESS","reference":"TEST-1"}'
   ```

---

## 6. Relevant Code Files (for maintainers)

| File | Responsibility |
|---|---|
| `src/app/api/icrop/upload-batch/route.ts` | Admin batch creation + test terminal JSON print |
| `src/app/api/icrop/next/route.ts` | Worker batch claim (`POST`) |
| `src/app/api/icrop/webhook/route.ts` | Per-lead result callback validation & handling |
| `src/app/api/icrop/[id]/ack/route.ts` | Retired endpoint (`410`) |
| `src/lib/icrop-jobs.ts` | `enqueueBatch`, `claimBatch`, `getBatchPayload`, `finish`, token auth |
| `src/lib/icrop-payload.ts` | `buildBatchPayload` — SO grouping, field shaping, demand code mapping |
| `src/app/(app)/dashboard/upload-to-icrop/*` | Admin Upload to i-CROP page and client component |
| `prisma/schema.prisma` | `IcropBatch` and `IcropLog` models |
| `prisma/manual-sql/add-icrop-batches.sql` | Idempotent SQL migration for batch table and `batchId` FK |
| `scripts/print-latest-icrop-json.ts` | CLI helper to print latest upload/batch JSON |
| `tests/icrop.test.cjs` | DB integration tests (batch grouping, concurrency, partial results, legacy fallback) |
| `tests/icrop-payload.test.mjs` | Unit tests for payload builder and demand codes |
