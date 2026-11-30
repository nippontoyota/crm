# Nippon CRM

Sales CRM built with Next.js 15 (App Router, TypeScript), Tailwind CSS 4 and Prisma.

## Roles

| Role | Access |
| --- | --- |
| Admin | Everything, including **Users** (create / edit / disable CAC and Sales Officer accounts, reset passwords) |
| CAC | CRM modules (coming soon) |
| Sales Officer | CRM modules (coming soon) |

Only the admin creates accounts. There is no public sign-up.

## Run locally

```bash
npm install
npm run db:push    # create the database tables
npm run db:seed    # create the first admin from SEED_ADMIN_* in .env
npm run dev        # http://localhost:3000
```

Copy `.env.example` to `.env` on a new machine and set `SESSION_SECRET` and the `SEED_ADMIN_*` values.
The first admin's sign-in email and password are the `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` values in `.env`.

## Database

Local development uses SQLite (`prisma/dev.db`). To move to PostgreSQL, change `provider` in
`prisma/schema.prisma` to `postgresql`, set `DATABASE_URL` to a `postgresql://` URL and run `npm run db:push`.
