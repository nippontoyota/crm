# Tasks

## 1. Catalog and data model

- [x] 1.1 Add suffix-scoped active colors and nullable booking detail fields to Prisma, plus an additive SQL migration; verify schema validation and migration coverage.
- [x] 1.2 Extend Admin model settings to manage colors under each existing suffix and relabel variants as suffixes; verify admins can add/deactivate colors and existing suffix/model records remain intact.
- [x] 1.3 Provide active model, suffix, and suffix-color choices to the booking form; verify suffix and color options are constrained to their configured parents.

## 2. SO booking flow

- [x] 2.1 Extend booking validation and action for customer name, Aadhaar-linked phone, second phone, address, vehicle selections, and an amount greater than zero; remove Order ID from the new booking action and atomically save the details, sync core lead name/phone/address, update interested model/suffix, and write activity.
- [x] 2.2 Replace the Order ID drawer with the booking detail form; verify the first suffix/color are required, the second selections are optional, second choices omit already selected options, and changing a parent selection clears invalid children.
- [x] 2.3 Display saved booking customer, vehicle, and amount details on the lead record and show a concise booking summary in activity; verify old bookings without new detail fields still render safely.

## 3. Integration verification

- [x] 3.1 Run Prisma validation, ESLint, TypeScript checking, and the production build; inspect active/inactive catalog choices, invalid parent-child IDs, duplicate second selections, positive amount validation, and synchronization of core lead customer fields.
