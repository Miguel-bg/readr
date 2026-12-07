# D1 migrations

Ground rule: `d1/schema.sql` uses `create table if not exists` for everything, which
**does not add columns or indexes to tables that already exist in the remote database**.
Every schema change to a table already in production needs:

1. The updated `schema.sql` (for new databases, e.g. fresh tests/dev);
2. ONE migration here, numbered in order, using the most idempotent `alter` /
   `create index` available (SQLite has no `add column if not exists`; running it
   twice and getting "duplicate column" means it was already applied).

Run: `npx wrangler d1 execute readr --remote --file=d1/migrations/000X-name.sql`
