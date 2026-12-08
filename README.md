<div align="center">

# Readr 📚

**A social reading platform to import, create, organize, and enjoy books across screens.**

Readr offers a desktop reading experience inspired by [TextStack](https://github.com/mrviduus/textstack) and a mobile reading experience inspired by [Liseur](https://github.com/chmouel/liseur). Built with Next.js and deployed on Cloudflare Workers, with Cloudflare D1 as its database and file store.

[![Live app](https://img.shields.io/badge/Live%20App-Open%20Readr-0ea5e9?style=for-the-badge)](https://readr.miguxl.workers.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js&style=for-the-badge)](https://nextjs.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white&style=for-the-badge)](https://workers.cloudflare.com/)

[Try the live app](https://readr.miguxl.workers.dev/) · [Report an issue](https://github.com/Miguel-bg/readr/issues) · [Source code](https://github.com/Miguel-bg/readr)

</div>

---

## Contents

- [What is Readr?](#what-is-readr)
- [Features](#features)
  - [Reading experience](#reading-experience)
  - [Personal library](#personal-library)
  - [Social reading](#social-reading)
  - [Create and publish books](#create-and-publish-books)
  - [Importing books](#importing-books)
  - [Personalization and accessibility](#personalization-and-accessibility)
- [Supported formats](#supported-formats)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Performance](#performance)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Cloudflare configuration and deployment](#cloudflare-configuration-and-deployment)
- [Security and data](#security-and-data)
- [Current scope](#current-scope)
- [Acknowledgements](#acknowledgements)
- [License](#license)

---

## What is Readr?

Readr is a web-based reading platform that brings together a personal ebook library, customizable reading tools, book creation, and social features.

It is designed around two reading interfaces:

- **TextStack:** a continuous-scroll column, inspired by TextStack and used by default on desktop.
- **Liseur:** a paginated column pager with tap zones, inspired by Liseur and used by default on mobile.

Both interfaces can be selected on any screen, and both share the same anchor-based position model, so switching mode, font, margin or device never loses the exact reading spot.

Beyond opening books, Readr lets readers keep their place, organize books into reading states, save bookmarks and highlights, write reviews, follow other readers, and create books with chapters.

**Live application:** [readr.miguxl.workers.dev](https://readr.miguxl.workers.dev/)

## Features

### Reading experience

- Two reading modes on every screen: **continuous scroll** and **paginated**. The engine defaults to scroll on desktop and paginated on mobile, and the reader can override it at any time.
- Paginated mode supports tap zones, a chapter scrubber, and swipe gestures; scroll mode keeps a single centered column.
- Anchor-based position tracking: a saved position is the global word index of the first visible word, never a page number. Reflowing text with a different font, line spacing, column width, reading mode or viewport re-anchors to the same word.
- Local-first reading progress: every scroll/page turn writes the position to local storage immediately, then syncs to D1 after ~3 seconds of idle, on chapter change, and when the tab becomes hidden or closes. Conflicts are resolved by `updated_at`, so a stale request never overwrites a newer position from another device.
- Chapter and table-of-contents navigation.
- In-book text search with navigation to matching content.
- Bookmarks with optional notes. A bookmark is identified by its anchor, so multiple bookmarks inside the same chapter are preserved and reflow does not duplicate them.
- Text highlights in yellow, green, blue, and pink, with optional notes.
- Text selection actions, including copy, highlight, note, dictionary lookup, and sharing.

| Desktop (TextStack-inspired) | Mobile (Liseur-inspired) |
| :---: | :---: |
| ![Desktop reader](docs/screenshots/desktop-reader.png) | ![Mobile reader](docs/screenshots/mobile-reader.png) |

### Personal library

- Import and manage personal books.
- Keep imported books separate from books created in Readr.
- Organize titles with reading states:
  - Saved
  - Want to read
  - Currently reading
  - Completed
- Browse the library and search by book title or author.
- Store book details such as title, author, description, cover, genre, language, publication year, publisher, and tags when available.
- Resume reading using saved progress.

### Social reading

- Reader accounts and public-facing profile information.
- Follow and unfollow other readers.
- Book reviews with a 1–5 rating and written review content.
- Like and dislike reactions on books.
- Activity records associated with readers and books.
- Community and public-library areas in the application.

### Create and publish books

- Create books separately from imported files.
- Add book information, including title, author, description, cover, genre, language, publication year, publisher, and tags.
- Write and organize chapters.
- Save a created book as a draft or publish it.
- Keep created books and their chapters associated with the account that owns them.

### Importing books

Readr currently accepts these import formats:

| Format | Parser / library | Notes |
| --- | --- | --- |
| EPUB | JSZip | EPUB archive and its internal resources are processed for reading. |
| PDF | PDF.js (`pdfjs-dist`) | PDF documents are processed for reading and text access. |
| DOCX | Mammoth | Word documents are converted into readable content. |

Parsing runs entirely in the browser. The file is read as an `ArrayBuffer`, the parser is loaded on demand, and only the normalized result is sent to the server. The Worker never receives the raw file for processing, never loads a Node-only parser, and never runs CPU- or memory-heavy extraction. The PDF worker is bundled locally by the build (no external CDN), and there is no `Buffer`, `fs` or `process.versions.node` fallback in the parser.

Imported book records can include metadata, cover information, and a table of contents when that information is available in the source document.

### Personalization and accessibility

- Six reader color themes: light, cream, sepia, gray, dark, and black.
- Reader typefaces: Literata, Georgia, Source Sans 3, and OpenDyslexic.
- Adjustable font size, text alignment, line spacing, column width (narrow, normal, wide), and screen brightness.
- Reading mode toggle (paginated or continuous scroll) available in both the desktop settings drawer and the mobile reading sheet; the choice persists across sessions.
- Light and dark application themes.
- Interface localization for Portuguese, English, and Spanish.

## Supported formats

| Format | Import | Reading workflow |
| --- | :---: | --- |
| EPUB | ✅ | Reflowable ebook content |
| PDF | ✅ | PDF document content |
| DOCX | ✅ | Converted document content |

Other formats such as MOBI, AZW/AZW3, CBZ/CBR, and audiobook files are **not listed as supported import formats** in the current application configuration.

Metadata and cover extraction depend on the information available in the source file. A scanned PDF without a text layer may require OCR; OCR is not documented as part of the current import pipeline.

## Technology stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Framework | Next.js 16.5 | App Router and application rendering |
| UI | React 19 | Component-based interface |
| Language | TypeScript 5 | Typed application code |
| Styling | Tailwind CSS 3 | Responsive styling |
| Reader state | Zustand 5 (+ `persist`) | Reader preferences, reading mode and local-first progress |
| Localization | next-intl 4 | Portuguese, English, and Spanish interface messages |
| App theme | next-themes 0.4 | Light and dark application themes |
| Edge runtime | Cloudflare Workers | Application runtime and deployment target |
| Next.js adapter | OpenNext for Cloudflare 1.20 | Builds the Next.js application for Workers |
| Database | Cloudflare D1 (SQLite) | Application records and reading data |
| EPUB processing | JSZip (browser) | Reading EPUB package contents |
| PDF processing | PDF.js `pdfjs-dist` (browser, bundled worker) | PDF rendering and text access |
| DOCX processing | Mammoth (browser) | DOCX content conversion |
| Icons | Lucide React | Interface icons |

## Architecture

Readr is deployed as a Next.js application running on Cloudflare Workers. Cloudflare D1 is the application's database. The repository configuration does not define a separate Supabase, R2, or KV service.

```text
Browser (desktop or mobile)
        │
        ▼
Next.js / React application
        │
        ▼
Cloudflare Worker via OpenNext
        │
        ▼
Cloudflare D1 (SQLite)
```

The import flow runs in the browser first: EPUB, PDF or DOCX → in-browser parser → normalized chapters/blocks → Worker RPC → D1. Only the normalized content and optional original file backup reach the Worker; the parsing itself never runs on the edge. Reader, library, profile and community screens then read that data back through the Worker.

Reading progress takes the opposite route. The reader writes the anchor to `localStorage` synchronously, then a debounced background call sends it to D1. On startup the two records are compared by timestamp and the newer one wins, so offline reading and multiple devices converge without losing the last position.

### Data storage

- Relational application data is defined in [`d1/schema.sql`](d1/schema.sql), with incremental changes in [`d1/migrations`](d1/migrations).
- Imported book content is stored as JSON content chunks in `book_content`.
- File records and binary file chunks are represented by `files` and `file_chunks` tables.
- The schema separates imported books (`books`) from books created in Readr (`created_books` and `chapters`).
- Reading progress, shelves, reviews, reactions, follows, activities, bookmarks, and highlights have dedicated tables.

The schema splits larger content and files into chunks to stay within D1's per-row size constraints.

## Performance

The current build keeps page weight and data latency low:

- List endpoints return metadata only; full book text and chapters are loaded on demand.
- Anonymous public lists use a short-lived, per-isolate cache. Authenticated responses are never shared.
- The browser deduplicates concurrent reads and caches them briefly, invalidating on auth changes, tab focus and mutations.
- EPUB, PDF and DOCX parsers and image compression are loaded only when needed, in the browser; they are excluded from the Worker bundle so edge invocations stay small and fast.
- Reading progress is local-first: position updates touch `localStorage` in the same frame, and D1 syncs are debounced to one request per idle period instead of one per scroll event.
- New covers and avatars are resized to WebP on upload when that reduces their size.
- D1 indexes cover catalog ordering, reading progress, shelves and social aggregates.
- Search is debounced, and long book grids render in batches.

Measurements, implementation notes and the performance checklist live in [`docs/performance.md`](docs/performance.md).

## Project structure

```text
.
├── d1/
│   ├── schema.sql              # Cloudflare D1 schema
│   └── migrations/             # Incremental D1 migrations
├── docs/
│   ├── performance.md          # Performance notes and measurements
│   └── screenshots/            # Screenshots used by this README
├── public/
│   └── fonts/                  # Reader fonts
├── scripts/                    # Development and validation scripts
├── src/
│   ├── app/                    # Next.js routes and API handlers
│   ├── components/
│   │   ├── auth/               # Session and profile providers
│   │   ├── books/              # Book cards, library and shelves
│   │   ├── customization/      # App and reader customization
│   │   ├── editor/             # Book creation and editing
│   │   ├── home/               # Home and continue-reading UI
│   │   ├── layout/             # App shell, header and sidebar
│   │   ├── reader/v2/          # TextStack and Liseur reader interfaces
│   │   └── ui/                 # Shared UI and providers
│   ├── lib/                    # Parsers, data access and reader sources
│   ├── messages/               # pt, en and es translations
│   ├── server/                 # Auth, D1 store and rate limiting
│   ├── store/                  # Zustand stores
│   ├── styles/                 # Application and reader styles
│   └── types/                  # Shared TypeScript types
├── .env.example                # Local environment template
├── open-next.config.ts
├── package.json
└── wrangler.jsonc              # Workers and D1 bindings
```

## Getting started

### Prerequisites

- Node.js 20.9 or newer (the minimum for Next.js 16) and npm.
- A local checkout of this repository.

### 1. Clone the repository

```bash
git clone https://github.com/Miguel-bg/readr.git
cd readr
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure the local secret

Copy the environment template to `.dev.vars`:

**Windows PowerShell**

```powershell
Copy-Item .env.example .dev.vars
```

**macOS / Linux**

```bash
cp .env.example .dev.vars
```

Edit `.dev.vars` and set a strong local secret:

```dotenv
NEXTJS_ENV=development
JWT_SECRET=replace-with-a-long-random-secret
```

Do not commit `.dev.vars` or real secrets to Git.

### 4. Initialize the local D1 database

```bash
npx wrangler d1 execute readr --local --file=d1/schema.sql
```

For an existing local database, apply pending migrations in order. See
[`d1/migrations/README.md`](d1/migrations/README.md) for the rules.

```bash
npx wrangler d1 execute readr --local --file=d1/migrations/0003-read-performance.sql
```

### 5. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Useful development commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the Next.js application |
| `npm run preview` | Build and preview the Cloudflare Worker locally |
| `npm run deploy` | Build with OpenNext and deploy to Cloudflare Workers |
| `npm run lint` | Run ESLint (Next.js and TypeScript rules) |
| `npm run check:reader-translations` | Check reader translation files |
| `node scripts/check-read-cache.mjs` | Check browser read-cache invalidation and deduplication |
| `npm run cf-typegen` | Generate Cloudflare environment types |

## Cloudflare configuration and deployment

The Cloudflare configuration lives in [`wrangler.jsonc`](wrangler.jsonc).

- Worker name: `readr`
- D1 binding: `DB`
- D1 database: `readr`
- Worker entry point: `.open-next/worker.js`
- Static assets: `.open-next/assets`

### Configure the production secret

Set the JWT signing secret through Wrangler rather than hard-coding it in the repository:

```bash
npx wrangler secret put JWT_SECRET
```

### Apply the D1 schema

For a remote database, run the schema command with `--remote`:

```bash
npx wrangler d1 execute readr --remote --file=d1/schema.sql
```

The schema uses `CREATE TABLE IF NOT EXISTS` and can be applied repeatedly for initial setup. It does not alter existing tables, so changes to an existing production database also need the matching migration from `d1/migrations`:

```bash
npx wrangler d1 execute readr --remote --file=d1/migrations/0003-read-performance.sql
```

Review schema changes carefully before applying them to a production database.

### Deploy

```bash
npm run deploy
```

`npm run deploy` builds the app with OpenNext and uploads the Worker through Wrangler, so it can be run from a local checkout. If the repository is connected to Cloudflare Workers Builds, pushes to `main` trigger the same build and deploy automatically.

The production application is available at:

**[https://readr.miguxl.workers.dev/](https://readr.miguxl.workers.dev/)**

## Security and data

- Password credentials are stored as PBKDF2-derived hashes; the current configuration uses 310,000 iterations, and the derivation runs in the browser so the raw password never leaves it.
- Authentication uses signed JWTs in `HttpOnly` cookies.
- `JWT_SECRET` is configured as a Cloudflare Worker secret in production.
- The database schema associates books and created content with user accounts.
- The schema distinguishes public cover/avatar files from private book-file records.
- Account deletion is exposed in the settings interface.

Do not use production credentials, real user data, or private book files in local development examples or screenshots.

## Current scope

The repository currently configures EPUB, PDF, and DOCX imports. Features such as OCR for scanned PDFs, MOBI/AZW support, audiobook playback, external device synchronization, and ebook export should not be assumed to be available unless they are implemented and documented separately.

The live application may evolve faster than this README. Please open an issue when you find a discrepancy between the documentation and the current application.

## Acknowledgements

Readr's reading interfaces take inspiration from these open-source projects:

- [TextStack](https://github.com/mrviduus/textstack) — desktop reading experience.
- [Liseur](https://github.com/chmouel/liseur) — mobile reading experience.

Readr is an independent project and is not affiliated with either project.

## License

Readr is released under the [MIT License](LICENSE).

## Author

Created by **Miguel Braga**.

- GitHub: [@Miguel-bg](https://github.com/Miguel-bg)
- Project: [github.com/Miguel-bg/readr](https://github.com/Miguel-bg/readr)
