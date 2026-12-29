# Manual SQL

One-off migration scripts applied by hand to the Supabase database before the
corresponding `schema.prisma` changes were committed. They are kept here for
history and so a fresh database can be brought up to parity, not run
automatically by Prisma Migrate (we do not use Prisma Migrate).

## How these were applied

Against the production Supabase DB, through the SQL editor or:

```powershell
psql "$env:DATABASE_URL_UNPOOLED" -f prisma/manual-sql/<file>.sql
```

Each file is written to be idempotent (`IF NOT EXISTS`, `ADD COLUMN IF NOT
EXISTS`, etc.), so re-running is safe.

## Workflow going forward

For a new schema change:

1. Write the raw SQL here as `add-<thing>.sql`, idempotent.
2. Apply it with `psql` against `DATABASE_URL_UNPOOLED`.
3. Update `prisma/schema.prisma` to match and commit both together.
4. Run `npx prisma generate` and `npx tsc --noEmit` before pushing.
