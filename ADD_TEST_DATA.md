# Adding Test Leads for i-CROP Upload Feature

## Option 1: Using Prisma Studio (Easiest)

```bash
npx prisma studio
# Open http://localhost:5555 in your browser
# Go to the "lead" table
# Click "Create record" and add the following leads:
```

### Lead 1 - Ready for i-CROP Upload
| Field | Value |
|-------|-------|
| **name** | Test Customer Bangalore |
| **phone** | 9876543210 |
| **email** | test1@nipponcrm.local |
| **city** | Bangalore |
| **source** | Website |
| **leadSubSource** | NIPPON WEBSITE |
| **status** | QUALIFIED |
| **qualifiedAt** | 2026-12-30 |
| **modelId** | (select Model S from car_model) |
| **branchId** | (select Bangalore Branch from branch) |
| **cacId** | (select CAC user from user table) |
| **icropFilledAt** | <leave blank/NULL> |
| **nextFollowUpAt** | 2026-12-31 |

### Lead 2 - Ready for i-CROP Upload
| Field | Value |
|-------|-------|
| **name** | Test Customer Hyderabad |
| **phone** | 9876543211 |
| **email** | test2@nipponcrm.local |
| **city** | Hyderabad |
| **source** | Meta |
| **leadSubSource** | FACEBOOK |
| **status** | QUALIFIED |
| **qualifiedAt** | 2026-12-30 |
| **modelId** | (select Model 3 from car_model) |
| **branchId** | (select Hyderabad Branch from branch) |
| **cacId** | (select CAC Hyderabad from user table) |
| **icropFilledAt** | <leave blank/NULL> |

### Lead 3 - Already Uploaded
| Field | Value |
|-------|-------|
| **name** | Already Uploaded Customer |
| **phone** | 9876543299 |
| **email** | uploaded@nipponcrm.local |
| **city** | Bangalore |
| **source** | Website |
| **status** | QUALIFIED |
| **qualifiedAt** | 2026-12-29 (yesterday) |
| **modelId** | (select Model S from car_model) |
| **branchId** | (select Bangalore Branch from branch) |
| **cacId** | (select CAC Bangalore from user table) |
| **icropFilledAt** | 2026-12-30T15:00:00 (1 hour ago) |

### Lead 4 - PENDING Lead
| Field | Value |
|-------|-------|
| **name** | PENDING Lead Delhi |
| **phone** | 9876543212 |
| **email** | pending@nipponcrm.local |
| **city** | Delhi |
| **source** | Tele-in |
| **leadSubSource** | REFERENCE |
| **status** | PENDING |
| **qualifiedAt** | <leave blank> |
| **branchId** | (select Delhi Branch from branch) |
| **cacId** | (select CAC Delhi from user table) |
| **icropFilledAt** | <leave blank/NULL> |

---

## Option 2: Using SQL Directly

Run this SQL against your Supabase database (replace IDs as needed):

```sql
-- Get existing IDs first:
-- SELECT id, name FROM branch;
-- SELECT id, name FROM car_model;
-- SELECT id, name, role, branchId FROM "user";

-- Then insert leads:

-- Lead 1: QUALIFIED, Bangalore, Model S
INSERT INTO "Lead" (name, phone, email, city, source, "leadSubSource", status, "qualifiedAt", "modelId", "branchId", "cacId", "icropFilledAt", "nextFollowUpAt", "createdAt")
VALUES (
  'Test Customer Bangalore', 
  '9876543210', 
  'test1@nipponcrm.local', 
  'Bangalore', 
  'Website', 
  'NIPPON WEBSITE', 
  'QUALIFIED', 
  NOW(), 
  1,  -- Model S ID
  1,  -- Bangalore Branch ID
  1,  -- CAC Bangalore ID
  NULL,  -- icropFilledAt (ready for upload)
  NOW() + INTERVAL '1 day',  -- nextFollowUpAt
  NOW()  -- createdAt
);

-- Lead 2: QUALIFIED, Bangalore, Model 3
INSERT INTO "Lead" (name, phone, email, city, source, "leadSubSource", status, "qualifiedAt", "modelId", "branchId", "cacId", "icropFilledAt", "nextFollowUpAt", "createdAt")
VALUES (
  'Test Customer Hyderabad', 
  '9876543211', 
  'test2@nipponcrm.local', 
  'Hyderabad', 
  'Meta', 
  'FACEBOOK', 
  'QUALIFIED', 
  NOW(), 
  2,  -- Model 3 ID
  2,  -- Hyderabad Branch ID
  2,  -- CAC Hyderabad ID
  NULL,  -- icropFilledAt (ready for upload)
  NOW() + INTERVAL '1 day'
);

-- Lead 3: PENDING, Hyderabad, Tele-in
INSERT INTO "Lead" (name, phone, email, city, source, "leadSubSource", status, "qualifiedAt", "branchId", "cacId", "icropFilledAt", "nextFollowUpAt", "createdAt")
VALUES (
  'PENDING Lead Hyderabad', 
  '9876543212', 
  'pending@nipponcrm.local', 
  'Hyderabad', 
  'Tele-in', 
  'REFERENCE', 
  'PENDING', 
  NULL,  -- no qualifiedAt yet
  3,  -- Hyderabad Branch ID
  3,  -- CAC Hyderabad ID
  NULL,  -- icropFilledAt (ready for upload)
  NOW(),  -- nextFollowUpAt
  NOW()
);

-- Lead 4: Already uploaded
INSERT INTO "Lead" (name, phone, email, city, source, status, "qualifiedAt", "modelId", "branchId", "cacId", "icropFilledAt", "nextFollowUpAt", "createdAt")
VALUES (
  'Already Uploaded Customer', 
  '9876543299', 
  'uploaded@nipponcrm.local', 
  'Bangalore', 
  'Website', 
  'QUALIFIED', 
  NOW() - INTERVAL '1 day',  -- qualified yesterday
  1,  -- Model S ID
  1,  -- Bangalore Branch ID
  1,  -- CAC Bangalore ID
  NOW() - INTERVAL '1 hour',  -- icropFilledAt (1 hour ago)
  NULL,  -- nextFollowUpAt
  NOW()
);
```

Replace the ID numbers (1, 2, 3) with the actual IDs from your database tables.

---

## Option 3: Using Prisma Migrate & Seed

1. Run `npx prisma migrate dev --name add-test-leads`
2. Add lead creation to `prisma/seed.ts`
3. Run `npm run db:seed`

---

## After Adding Test Data

1. **Refresh** the page at `http://localhost:3000/dashboard/upload-to-icrop`
2. **You should see:**
   - **First table**: "Ready for i-CROP upload" with 3 leads (QUALIFIED/PENDING, icropFilledAt=null)
   - **Second table**: "Already uploaded i-CROP leads" with 1 lead (icropFilledAt set)
   - Filter by branch and model works
   - "Upload to i-CROP" button functional

---

## Verification Checklist

- [ ] Lead 1 appears in "Ready for i-CROP upload" table (QUALIFIED, Bangalore, Model S)
- [ ] Lead 2 appears in "Ready for i-CROP upload" table (QUALIFIED, Hyderabad, Model 3, PENDING)
- [ ] Lead 3 appears in "Already uploaded i-CROP leads" table (icropFilledAt set)
- [ ] Lead 4 appears in "Ready for i-CROP upload" table (PENDING, Tele-in)
- [ ] Branch filter works (select Bangalore/Hyderabad/Mumbai)
- [ ] Model filter works (select Model S/Model 3/Model X)
- [ ] "Upload to i-CROP" button functional (calls API endpoint)
