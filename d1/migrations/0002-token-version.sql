-- JWT revocation via token_version.
-- Applied to the remote D1 database on 2026-11-06: it was missing from the first
-- pass because schema.sql's `create table if not exists` does not alter existing
-- tables; the missing column broke every session (D1_ERROR: no such column: token_version).
alter table profiles add column token_version integer not null default 0;
