# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Static website for Foggy Hex, a Barcelona music collective: Nuxt 4, Vue 3, Nuxt Content, Tailwind 3 + Sass. Site copy is mostly Spanish. [README.md](README.md) and [docs/event-lifecycle.md](docs/event-lifecycle.md) hold the full architectural rationale.

## Commands

Use npm (not Yarn/Corepack). CI, the README and `.nvmrc` use Node 24.22.3; `package.json` `engines` records the supported ranges.

```sh
npm ci              # postinstall runs `nuxt prepare`, needed for auto-imports and generated tsconfig/ESLint config
npm run dev
npm run lint
npx eslint app/pages/index.vue   # lint a single file
npm run typecheck
npm run generate    # static site into .output/public
npm run preview     # serves .output/public at http://127.0.0.1:4320; re-generate after edits
```

There are no tests (Vitest is deliberately deferred). Verification is lint + typecheck + generate, which is what [.github/workflows/verify.yml](.github/workflows/verify.yml) runs. None of these check event rollover, archive deduplication, biography sanitization or session/artist references, so review those by hand when touching them.

## Working rules

- Ask for explicit authorization before commits, pushes, PRs or production deploys.
- Check for existing local changes before editing; never overwrite them.
- Work only in this checkout; do not create duplicate copies of the repository.
- Never run browser checks, on localhost, local builds or production: no built-in browser, Chrome, headless browser or screenshot scripts. The user does all browser checks manually.
- Follow-up changes to design, layout and other visual behaviour are requested manually by the user when needed; don't make unrequested ones.

## Branches and deployment

`main` is source; `deploy` is generated static output and is never edited by hand. cPanel pulls `deploy` and rsyncs it with `--delete` into `public_html` ([.cpanel.yml](.cpanel.yml)).

Deploy with `npm run deploy:static -- -Message "Deploy <description>"` ([scripts/publish-static.ps1](scripts/publish-static.ps1)). It pushes `deploy`, then [scripts/cpanel-deploy.ps1](scripts/cpanel-deploy.ps1) updates and deploys it through the cPanel API when the `CPANEL_API_TOKEN` user environment variable is set (`npm run deploy:check` is the read-only test; never print the token). The server runs the `.cpanel.yml` on `deploy`, which differs from the copy on `main`; publishing never overwrites it. It requires a clean `main` (untracked files count) that matches `origin/main`, and a local `deploy` containing `origin/deploy`.

Build-output patterns in `.gitignore` are anchored with a leading `/`; keep new ones anchored so they don't hide source folders such as `app/pages/events/`.

## Event model

One record per concert in `content/shows/*.md` (frontmatter only, collection type `data`) drives the upcoming card, the detail page `/events/<slug>` and, after its date, the archive card. There is no publish flag and no second announcement or archive file.

- Schema: [shared/schemas/show.ts](shared/schemas/show.ts), wired in [content.config.ts](content.config.ts). `date` is normally `DD/MM/YY`; ISO is also parsed.
- `content/past` is card-only history without detail pages. The `agenda` collection is defined but nothing in `app/` queries it.
- Data flow: [pages/index.vue](app/pages/index.vue) selects summary fields only (to keep biographies out of the homepage payload; extend both the `select` and the `EventSummary` type in [app/types/events.ts](app/types/events.ts) when a card needs a new field) → pure functions in [utils/eventListings.ts](app/utils/eventListings.ts) split upcoming/archived → presentational components.
- "Today" is the Europe/Madrid calendar date from [useEventCalendarDate](app/composables/useEventCalendarDate.ts). It keeps the build-time value through hydration, then refreshes on mount, every minute and on focus. Utils take the date as an argument and read no clock. A show turns past the day *after* its date.
- Browser rollover only reshuffles shipped content; the static HTML stays at the build date until the next deploy.
- The homepage links only the nearest show plus two more (and archived ones), so it also registers every show's detail page with `prerenderRoutes()`. Keep that when changing the homepage query.
- `layoutVariant: split-venues` uses `sessions`, which reference artists via `supportingArtistId` → `bands[].id`; the first band is the featured artist. Keep event-specific names out of components. Example: `content/shows/colleen.md`. This variant has its own image layout in `EventDetail`, separate from the standard one.
- `bands[].description` is raw HTML and must be rendered through `ArtistBiography`, which runs `sanitizeArtistBiography` on server and client.

## Other conventions

- Taki Onqoy profiles exist in three routes (`/taki-onqoy`, `/es/taki-onqoy`, `/cat/taki-onqoy`). Translated copy and SEO wording live in each route; shared presentation in `TakiOnqoyProfile`; shared facts, image paths and links in [app/data/takiOnqoy.ts](app/data/takiOnqoy.ts). Language differences such as listed appearances and modification dates are intentional.
- `siteUrl` is defined once in [nuxt.config.ts](nuxt.config.ts); read it via `useRuntimeConfig().public.siteUrl`.
- `public/sitemap.xml` is maintained by hand.
- Reusable types go in `app/types` with `import type`; collection item types come from `@nuxt/content`; component-only prop shapes stay in the component.
- Formatting (`.prettierrc`): 4 spaces, single quotes, no semicolons, ES5 trailing commas.
