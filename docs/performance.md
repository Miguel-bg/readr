# Performance pass — Readr

## Changes

- Browser read cache: 15 seconds, at most 100 entries, concurrent deduplication;
  invalidation on auth changes, tab focus and successful/failed mutation attempts.
  Server calls never use this browser cache.
- Public server cache: 10 seconds for three anonymous argument-free lists only;
  never includes authenticated responses. POST responses remain `private, no-store`.
- Import parsers and image compression loaded dynamically instead of on every page.
- Imported-book lists no longer load the text of every book (sequential N+1 removed).
- Author lists preserve page counts but omit chapters from the transmitted payload.
- Profile follower counts computed in one grouped query instead of up to 30 API calls.
- Dashboard catalog, shelves and reading preview no longer share one loading gate.
- Search debounced 150 ms; book cards rendered in batches of 30.
- New static image uploads resized to WebP only when smaller; GIFs preserved.
- Seven additive D1 indexes; migration is idempotent.
- Fixed Cloudflare `__name` error in the theme initialization script using `keep_names: false`.

## Image checklist

| Item | Treatment |
|---|---|
| 1 Compress images | New covers: maximum 1200 px; avatars: 384 px; WebP 82%, only if smaller. Existing uploads are not rewritten. |
| 2 Lazy loading | BookCover already uses lazy Image loading; import/compression modules now dynamic. |
| 3 Split chunks | Removed eager parser and reader-source imports from the shared data module. |
| 4 Cache API responses | Short browser cache, deduplication, explicit invalidation. |
| 5 CDN | Already served through Cloudflare Workers assets; no second CDN needed. |
| 6 Minify JS/CSS | Existing production Next build does this; no extra minifier added. |
| 7 Index database | Migration `0003-read-performance.sql`. |
| 8 Cut re-renders | Smaller payloads, debounced filtering, bounded card rendering, independent loading states. |
| 9 Debounce inputs | Local library search, 150 ms; header search is already submit-only. |
| 10 Paginate lists | Incremental rendering, 30 cards at a time. API metadata lists still return all records so filters and sorting remain complete. Server-side filtering/pagination is a future scaling step. |
| 11 Cut unused packages | Parsers are needed for supported file formats; deferred instead of removed. No new runtime package added. |
| 12 Defer extra scripts | No analytics/advertising scripts to defer; heavy application modules now lazy. |
| 13 Loading skeletons | Existing skeletons retained with independent completion by section. |
| 14 Load balancer | Not applicable: managed Workers deployment, no fleet of origin servers. |
| 15 Shrink API payloads | Removed full book text from imported lists and chapters from author-list responses. |
| 16 Pool DB connections | Not applicable to D1 bindings: no application TCP connection pool. |
| 17 Cache costly results | Anonymous public lists cached for 10 seconds, bounded to three keys per isolate. |
| 18 Fix N+1 | Removed sequential content fetch per imported book and per-person follower calls. |
| 19 Server-side caching | Short anonymous-only cache; private data is never shared. |
| 20 Lighthouse | Headless Lighthouse before/after runs, plus browser Resource Timing measurements. |

## Verification

`node scripts/check-read-cache.mjs` checks deduplication, expiry, failed requests,
auth/focus invalidation, in-flight invalidation and server isolation.
Lint, types, `npm audit` and the OpenNext build were run before deployment.

Measured on the published site, same network:

| Metric | Before | After |
|---|---|---|
| Lighthouse performance | 57 | 63 |
| Total blocking time | 2,730 ms | 1,510 ms |
| Largest contentful paint | 4.0 s | 3.7 s |
| Script transfer (Lighthouse) | 342 KB | 212 KB |
| Total page weight (Lighthouse) | 679 KB | 547 KB |
| Home DOMContentLoaded (Playwright) | 4,391 ms | 2,032 ms |
| `library_public` RPC (warm) | 2,549–4,186 ms | 362–661 ms |
| `library_public` server time | n/a | 0 ms cached, 283 ms cold |
| Console errors | `__name is not defined` | none |

Timings reflect this test network, not a production percentile or an authenticated
large-library benchmark. Server RPC duration is reported by the `Server-Timing`
response header; the remaining time is network and Worker overhead.
