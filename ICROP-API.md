# i-CROP worker integration

The CRM queues work when an assigned Sales Officer or Admin presses **Push to i-CROP**. The worker polls the CRM over HTTPS. It sends a result back to the CRM once the automation finishes.

## Configuration

Set separate random secrets in the CRM and the worker secret store. The local CRM uses the ignored .env file. Use distinct production values. Keep these tokens server-side and out of request logs.

- ICROP_API_TOKEN authorizes claims.
- ICROP_WEBHOOK_TOKEN authorizes result callbacks.

For a new deployment with the previous CRM schema, apply prisma/add-icrop-fields.sql followed by prisma/add-icrop-logs.sql, regenerate the Prisma client and restart the app. The log migration imports older requests and labels past form fills FILLED. It cannot infer whether those forms were registered.

## Claim one lead

Send a POST request with no body when the worker is ready. Each call can reserve a new job. The previous GET endpoint is retired.

```sh
curl --fail-with-body -X POST "$CRM_URL/api/icrop/next" \
  -H "Authorization: Bearer $ICROP_API_TOKEN"
```

HTTP 200 with JSON null means the queue is empty. Wait before polling again. Otherwise persist jobId and leadId before processing. The response is flat. This abbreviated example shows the identifiers and codes.

```json
{
  "jobId": "47c9c15d-805d-42dc-a2af-8bc19ced03eb",
  "leadId": 269,
  "leadNo": "L-00269",
  "demandStructure": "Replacement",
  "demandCode": "2_1",
  "tradeInMake": "10",
  "tradeInModel": "*000065",
  "tradeInYear": 2020,
  "tradeInKm": 15000,
  "icropMemo": "Requested a test drive",
  "icropCategory": "1",
  "icropSource": "107",
  "icropSubSource": "1",
  "icropContact": "33",
  "icropStatus": "21",
  "icropNext": "42"
}
```

The [response mapping](src/app/api/icrop/next/route.ts) includes customer contact and address, geography, enquiry source, model, variant, officer, branch and follow-up details. Geographic objects contain name and icropValue. Dates are ISO timestamps. Preserve codes exactly as strings. Demand codes are 0_0 for First Time, 1_0 for Additional and 2_1 for Replacement. Only Replacement uses vehicle details. Status 21 means Continue in the i-CROP form.

Older leads can contain null fields or free-text vehicle names. Report FAILED if required data is missing or mismatched. Log jobId, leadId and leadNo for correlation. Avoid logging the full customer payload.

## Report completion

Send the original jobId and numeric leadId. Use SUCCESS after confirming completion, or FAILED with a short diagnostic. The optional reference is limited to 150 characters and message to 1000. Keep customer data and credentials out of both. The previous lead-only acknowledgement endpoint returns 410.

```sh
curl --fail-with-body "$CRM_URL/api/icrop/webhook" \
  -H "Authorization: Bearer $ICROP_WEBHOOK_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"jobId":"47c9c15d-805d-42dc-a2af-8bc19ced03eb","leadId":269,"status":"SUCCESS","reference":"IC-12345"}'
```

Example failure body for a separate attempt

```json
{"jobId":"3c82cf6c-5642-40a0-b033-ce24dc8a4816","leadId":269,"status":"FAILED","message":"Model unavailable for selected maker"}
```

HTTP 200 confirms storage. Retry the same callback on network errors or 5xx with backoff. Identical retries return 200. A 400 indicates invalid fields, 401 invalid credentials, 404 an unknown job or mismatched lead, and 409 a conflicting or stale result. Investigate these before retrying.

## Reviewing attempts

Open the lead and refresh to see the i-CROP automation log. Each push creates one row with queue, start and finish times. FAILED can be retried immediately. If a worker disappears, check i-CROP for existing registration and stop the old worker before manually retrying after 30 minutes. Retrying marks the previous unfinished attempt EXPIRED. A callback for that expired attempt cannot update the new one.
