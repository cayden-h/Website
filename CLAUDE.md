# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Personal portfolio site for Cayden Hutcheson. Static HTML deployed on Vercel — no build step, no package manager, no tests. Edit a file, commit, push.

To preview locally, open the `.html` files directly in a browser, or run a static server from the repo root (e.g. `python3 -m http.server 8000`). The GitHub API fetch in `index.html` works either way; the `/_vercel/speed-insights/script.js` 404 locally is expected.

## Pages and their roles

- `index.html` — landing page. Hero, experience timeline (click-to-open modal), publications, projects (curated cards plus a live GitHub list), contact.
- `project.html` — per-repo detail page. Reads `?name=<repo>` from the URL, shows the curated copy for that repo, then fills in GitHub metadata, languages, and README. There is no router; `index.html` links here directly.
- `events.html` — hackathons / datathons / conferences (past events), presented as a Three.js spherical gallery: the viewer sits inside a sphere tiled with event cards (the events repeat to fill it). Drag/wheel to look around, tap a card to open a full-screen detail view. A "Looking ahead" HUD pill links to `upcoming.html`.
- `resume.html` — renders `resume.pdf` with pdf.js (canvas, selectable text layer, clickable links) plus Open and Download buttons. To update the resume, replace `resume.pdf`; nothing else changes.
- `upcoming.html` — searchable database of forward-looking opportunities: startup competitions, hackathons, trading/case/data competitions, and student programs (~75 entries, pruned each cycle). Search bar + category chips at top, two mutually-exclusive date-sort toggles ("By open date" / "By deadline") on the right, click-to-expand inline detail panels. Every row shows a date-provenance badge (confirmed / estimated / discontinued) under its deadline.

## Architecture conventions

**Each HTML file is self-contained.** Tailwind config, custom CSS, all JS, and (for `events.html` / `upcoming.html`) the page's data are inlined in the same file. There are no shared CSS or JS files. Adding new content usually means editing one file end-to-end.

**Theme is duplicated per page.** The Tailwind `theme.extend.colors` block (cream/sand/sage/slate) and the Space Grotesk font setup are copy-pasted into each HTML file's `<script>tailwind.config = {...}</script>`. If you change a color or font, update every page that uses it. The palette: `cream #FAF8F5`, `sand #E8E4DE`, `sage 300/400/500/600`, custom slate scale.

**Dependencies are CDN-only:** Tailwind Play CDN, GSAP + ScrollTrigger, Google Fonts (Space Grotesk), Three.js (ES module via an inline `importmap` in `events.html` only), and pdf.js (`resume.html` only). No bundler, no `node_modules`. Do not introduce a build step without discussing first.

**Data lives in the page that renders it:**
- Experience → `experienceData` object in `index.html`. Internships only; other roles (coaching, RA, research, RowdyHacks) belong in the About text, not here. The timeline and the modal are both rendered from it, in object order (newest first). `short` is the timeline date, `date` the modal date, `logo` a square PNG in `assets/logos/` (name without extension), `incoming: true` adds the “Incoming” label, `related: [key, label]` links to another entry. `metrics`, `highlights`, and `tech` are optional; empty sections are not drawn.
- Projects → `PROJECTS` object, in both `index.html` and `project.html` (keyed by repo name; keep the two in step).
- Events → `events` object in `events.html`. Each entry's `photos` array holds `[file, caption]` pairs; `file` is the name without `.jpg` inside `assets/events/<key>/`. The first photo is the one the detail view opens on, and the first four rotate on the sphere cards. Raw originals live in the gitignored `Events/` folder; to add a photo run `magick <src> -auto-orient -strip -resize '1080x1080>' -quality 75 assets/events/<key>/<name>.jpg` (handles HEIC too). `-auto-orient -strip` bakes the rotation into the pixels and removes the EXIF Orientation tag; do not use `sips -r`, which rotates the pixels but leaves the tag, so browsers rotate the photo a second time. Before publishing a photo, check it for emails, licence plates, and other people's details.
- People → `teammates` lists names, and the `PEOPLE` map in `events.html` links each name to LinkedIn, else Devpost, else GitHub. Only add links the person published themselves or that Cayden supplies; a name with no entry renders as plain text.
- Upcoming opportunities → `P` array in `upcoming.html`. Terse-key schema: `n` (name), `o` (org · location · duration), `c` (`"start"` for startup competitions and founder programs / `"swe"` for programs / `"case"` for competitions / `"hack"` for hackathons), `col` (brand hex), boolean flags `fly` `paid` `div` `self` `fin`, plus `dl` `open` `pay` `loc` `desc` `why` `link`, the provenance pair `v` + `vs` (see below), `yr` (class-year gate, required: `"any"` none / `"y2"` first- and second-years / `"y3"` class of 2028 / `"g29"` graduating Dec 2028 or later), and optional `x` (`YYYY-MM-DD`, the last useful day: the deadline, or the event start when no deadline is posted). `pass()` hides an entry the day after its `x`, so set `x` whenever an exact date is known. The filter/render logic depends on these exact fields, and rows are bucketed into the `SECS` sections by `c` + flags. When adding entries, append at the end — source order doesn't affect grouping. Strings get HTML-escaped at render time, so write `&` (not `&amp;`) in the data.

**Projects are curated first, live second.**
Entries in `PROJECTS` with `featured: true` render as cards without waiting for GitHub, so they survive rate limiting.
The "More on GitHub" list shows the other `PROJECTS` entries plus any public repo of `GITHUB_USERNAME` that is not listed, so new repos appear on their own.
Forks, `Website`, and any repo name containing `neetcode` are filtered out in `fetchGitHubRepos()`.
A team repo on someone else's account needs `owner` in both files; `project.html` will not load any other owner.

**`project.html` is loaded with a query string.**
`?name=<repo>` is parsed in `loadProject()`.
Don't break that contract, because `index.html` links to it.
The README is requested as `application/vnd.github.html`, so GitHub renders and sanitizes it; the page only repoints relative links and images.

**`events.html#<key>` opens that event directly.**
The project pages use this for their "Event photos" link, so renaming a key in `events` means updating `event` in `project.html`.

**Animations use GSAP + ScrollTrigger** with a consistent pattern: fade in + small Y/X translation on scroll. When adding sections, follow the existing `gsap.from(..., { scrollTrigger: { trigger, start: 'top 85%' } })` style so timing feels uniform.

**`events.html` is a fixed-viewport WebGL page, not a scroll page.** Cards are canvas-drawn textures (`drawCard`) on planes positioned by the `ROWS` lat/long table and oriented with `lookAt(0,0,0)`; the camera stays at the origin and look direction is driven by eased `lon`/`lat` (lerp in `animate()` — that lerp IS the smooth-scroll feel, don't replace it with direct assignment). Click vs drag is disambiguated by a movement threshold (`moved < 7`) in `onUp`. `openDetail`/`closeDetail` tween the tapped mesh toward the camera and fade the rest via per-mesh cloned materials — materials are cloned per card on purpose so opacity animates independently. The detail view is a DOM overlay (`#detail`), not WebGL. Its photo viewer and the fullscreen lightbox share `createStrip()`: photos keep their own aspect ratio, and a drag ends in a spring that keeps the release velocity, so don't add a CSS transition to `.strip-track`. Up to 4 of each event's `photos` rotate across its repeated sphere cards; an event with no photos gets the sage-gradient fallback card. Because the photos are local files drawn into WebGL textures, preview `events.html` through a local server — over `file://` the canvas taints and the cards fail to render.

**`upcoming.html` toggle is DOM-mutating, not re-rendering.** `toggle(i)` finds the row by `data-idx` and animates the `.detail` panel open/closed in place; only `setCat`, `doSearch`, and `setSort` call `render()` (which rewrites `innerHTML` and re-runs the GSAP stagger). Do not regress this — making `toggle()` re-render replays the stagger on every click and feels broken.

**`upcoming.html` entries carry date provenance, and it is not decorative.**
Most programs on this page have not published their next cycle's dates, so the array mixes sourced facts with inferences.
The `v` field records which is which and `verifyBadge()` renders it under the deadline: `v:1` = confirmed, a date actually read off an official or authoritative page, with `vs` holding a short source label shown in the badge (e.g. `vs:"federalreserve.gov"`); `v:0` = estimated, inferred from prior-cycle timing and not confirmed for the coming cycle; `v:2` = discontinued, covering dead programs, retired names, and eligibility mismatches (grad-only, high-school-only).
Every entry must have a `v`, and every `v:1` must have a `vs` — a confirmed badge with no source defeats the point.

**Rules for researching `upcoming.html` data.**
These exist because earlier passes got them wrong, so treat them as hard constraints rather than style preferences:
- **A missing job posting is not evidence a program is dead.** These programs are off-cycle for most of the year, so checking whether a listing is live right now is misleading. Research when the program opened in previous cycles and store that as an explicit `v:0` estimate instead.
- **`v:2` requires positive evidence** — an explicit statement from the organisation, a domain that fails DNS, or an eligibility rule that excludes undergrads. Never infer it from silence.
- **Only compensated opportunities belong here.** Exclude unpaid programs and anything the student pays for. Exceptions: summits and insight events that compensate via flights, accommodation or goods; unpaid bank insight programs (they are the documented early-ID pipeline); and hackathons (free entry, food, swag and prize pools count).
- **Verify agent research before committing it.** Subagent reports have been wrong in both directions on this page — fabricated dates presented as sourced, and confident retractions of claims that were actually correct. Check any high-impact claim against the page yourself.
- **Program names are a common failure mode.** Whole clusters of plausible-sounding entries ("Sophomore Insight Day" at various banks) turned out not to exist. If a firm's own student page enumerates its programs and the name is absent, that is positive evidence the name is wrong — unlike a missing posting.

**`upcoming.html` date sorting reuses one parser across two views.** `setSort(mode, btn)` toggles `sortMode` between `''` (default category grouping via `SECS`), `'open'`, and `'dl'`; the two modes are mutually exclusive and clicking the active one returns to category view. When a sort mode is on, `render()` buckets the filtered list by month and orders soonest→furthest, using `dateKey()` to parse the freeform `open`/`dl` strings (e.g. `~Oct 2026`, `~Jan–Feb 2027`, `~Spring 2027`, `Aug 2026 / Mar 2027`) into a sortable `year*12 + month`. Rules: seasons map to a representative month (spring→Mar, summer→Jun, fall→Sep, winter→Dec); multi-date entries take the earliest; a month with no year resolves to its next upcoming occurrence relative to today; anything with no parseable month lands in a "Rolling / ongoing" bucket pinned last. In the open-date view, `open` strings starting with "Open now" lead, followed by a "Likely open" bucket for estimated months that have already passed. Within every group, `bySoonest()` puts exact `x` dates first. Sort works alongside the active category/search filter.
Status strings deliberately fall into that last bucket too (`Rolling / closes when filled`, `Program discontinued`, `Not open to college students`), which is why they are safe to use in `dl`/`open`.
Beware the inverse: any month name anywhere in the string is parsed, so a status string that happens to contain one (`"closed since March"`) will sort into that month.
Two shapes worth copying — `OPEN NOW (~July 2026)` surfaces live opportunities while still sorting correctly, and a hard date is written plainly as `Sept 30, 2026 (5pm ET)`.

## Deployment

Pushed to GitHub `main` → Vercel auto-deploys. The `/_vercel/speed-insights/script.js` reference and `window.si` shim at the bottom of each page are Vercel Speed Insights — leave them alone unless removing analytics.
