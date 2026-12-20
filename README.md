# v21 update: database-backed Atlas

See [DEPLOY.md](DEPLOY.md) for the Supabase backend setup, seed data, verification and deployment instructions. The original v20 notes follow.

# The Tanner Atlas · v0.4

A personal airport-code travel atlas, inspired by SFO departure boards. Static HTML/CSS/JavaScript; no backend, API key, npm, or build required.

## Launch locally
Open `index.html` in a browser, or run `python3 -m http.server 8000`.

## GitHub Pages
1. Create a repository named `tanner-atlas` at https://github.com/new (public for GitHub Free).
2. Upload the contents of this folder, including `.nojekyll`, directly to the repository root on `main`. Do not upload the zip itself.
3. Open Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` → `/(root)` → Save.
4. GitHub displays the published site address once deployed: `https://YOUR-USERNAME.github.io/tanner-atlas/`.

Hash routes work with static hosting and deep links, e.g. `/#/BER`, `/#/BER/fish` and `/#/fish` (after the repository base path).

Official instructions: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Update content
- `airports.json`: 399 codes from previous December 2026 network snapshot, including announced future/seasonal destinations. Not individually validated as current service.
- `fishing.json`: 9 sourced starter guides, with a source URL and a before-you-go note for each option. All other airports have discovery searches, not researched recommendations.
- `catches.json`: 100 distinct fish profiles, alternating 50 domestic (50 U.S. state-based entries) and 50 international, across 43 airports. Includes scientific name, original identification and habitat description, broad seasonal guidance, travel-light advice, observation/angling designation and regional references. The same catch is selected for all visitors each UTC day; the sequence repeats every 100 days. Another catch browses the sequence without changing the daily feature. The Fish directory includes a searchable catalog and each airport page shows associated species. Regional references are research starting points, not individually verified sightings, site access or fishing availability. This is not a live report or a season-aware recommendation engine.
- `catches.csv`: spreadsheet-friendly export of the 100 profiles. JSON is the source of truth; regenerate CSV if making changes.
- `index.html`: full app including embedded data for offline local preview.
- Run `python3 sync-data.py` after editing any JSON file; commit the updated index.html too.
- `.nojekyll`: bypasses Jekyll processing.

Fishing rules, availability, access and conditions change; always confirm with official authorities. External discovery links require internet access and are not endorsements. No live fishing reports, booking or availability integrations. The app is public if hosted on a public Pages site; do not put private notes, employee travel information or secrets in this repository.


## Fish photo system

Each fish profile now fetches a responsive hero image from Wikipedia/Wikimedia Commons at runtime using the scientific name, then caches the result in localStorage. This keeps the app GitHub Pages-friendly while giving each fish a real image on desktop and mobile.

Notes:
- Image availability depends on Wikimedia coverage for the species.
- Some profiles may show a portrait-style fish image rather than a wide habitat scene.
- If no image is available, the UI falls back to a graceful placeholder.


## v0.6 — fish at every airport

`fish-destinations.json` / `.csv` cover all 399 existing airport records. Each is a hand-assembled regional lead with a named water or region, likely regional species to research, habitat, trip approach, and rules/search links. These are NOT verified species observations, guaranteed fishing spots, or access confirmations. Nine earlier sourced starter spot guides and the original 100-species daily rotation remain separate. The directory defaults to all airports and can filter by habitat, species, location or sourced spot guides. General authority links are provided where identified; other destinations use targeted regulatory searches. Some waters are observation-first or require a regional day trip. The original fish image feature is still dependent on Wikipedia availability and does not guarantee a natural-habitat photo. Run `python sync-data.py` after editing JSON.


## v0.7 — Run at every airport

- `run-destinations.json` and `.csv`: 399 airport entries; each includes a named road/city path, trail/nature lead, and marathon/race discovery. 12 road leads link to published Great Runs route references; 16 airport entries link to Lonely Planet publisher descriptions of featured experiences (not full book text); 215 have named event leads. The remaining records use targeted race discovery. The named events and trail access have not been individually verified, and no race dates or Boston eligibility are asserted. Suggested workout lengths are not measured routes; follow official trail maps and confirm permissions/conditions. Some destinations require day trips, guides or walking rather than running. The inherited DJT code is questionable (West Palm Beach is PBI); retained to avoid breaking existing directory links, flagged in the Run guide. The 399-record network snapshot is inherited, not a fresh validation of United service.
- `/#/run` lists all destinations with filters for published route references, Epic Runs references, and named race leads. `/#/SFO/run` and similar URLs open the airport guide. Fish and all existing routes remain intact.
- Sources: Lonely Planet public publisher pages (Epic Runs of the World and North America), Great Runs, AllTrails, AIMS, World Athletics, UTMB Index, B.A.A. Original brief descriptions; no book text/maps copied. Search links are discovery tools, not citations or validated results.
- Edit JSON then run `python3 sync-data.py` to regenerate the embedded data. No build system or API keys required; GitHub Pages deployment remains manual.

## v0.8 — Strava route discovery

Every road and trail entry has a destination-specific web search restricted to Strava route pages. The directory filter “Published Strava links” surfaces eight hand-checked references: three running-route matches, two hiking maps, two segments and one nearby alternative running route. Those links are typed explicitly and do not override the original workout distances. Searches are not confirmed routes. The static app does not authenticate with Strava or access athlete data. Some Strava route saving, navigation or route-planning features require login or subscription. Edit the nested `road.strava` / `trail.strava` fields in `run-destinations.json` and rerun `python sync-data.py` to add more curated links.


## v0.9 — Expanded Strava integration

27 individually opened Strava course pages (17 trail-running routes, 10 hiking maps) added across 20 airports. 22 airports now have individual published links (including inherited segments and alternatives); 52 airports have city, regional or country catalog links. Added routes are supplementary, not automatic matches to existing suggestions. Metrics reflect the published listings, not local measurements. Checked on 2026-12-15; access, closures, sign-in requirements and in-app navigation not verified. Clubs and regional directories are not routes. All 798 original discovery searches remain. No authentication or backend added. `strava-routes.csv` contains the new course records.

## v0.10 — expanded Strava library

Added 310 distinct individual course URLs (275 trail-running routes, 35 hiking maps), for 345 distinct Strava links including existing segments and 66 airport gateways. Source: Strava's public regional catalogs and linked course pages, accessed 2026-12-15 via indexed web results. Not a current trail-condition check. Distances and elevation are published values; metric conversions are rounded. Unknown elevation is shown as not listed. Airport assignments are regional travel ideas, not a promise of proximity or transport; long, technical or race routes require extra planning.

Use the Run page's global course browser to search by airport, city, country or course and filter by activity, distance and ascent. The airport guides retain individual course cards. `strava-routes-added.csv` contains the new courses, `strava-routes.csv` contains all additional course cards, and `run-destinations.json` includes the original individual road/trail links as well.

## v0.11 — Mobile Strava handoff

For the 343 individual route URLs, the app now derives the standard HTTPS route permalink (`https://www.strava.com/routes/<id>`), preserving identifiers as strings. On touch-first devices the main link navigates directly in the current tab, allowing operating-system app-link handling; the original catalog page remains a separate fallback. Desktop retains its public course link and adds the direct permalink. The two segments retain their original URLs. No custom URI scheme, authentication or backend is used.

Strava documents app opening for shared community-route links: https://support.strava.com/en-us/articles/15401756-how-do-community-routes-on-strava-work . The derived permalink was verified on the web for Stanley Park Seawall; all other derived permalinks and actual iOS/Android app handoffs are not individually verified. Device settings, browser context, login and Strava's own link handling can affect behavior. If the route opens in the browser, save it in Strava and open it via the app's saved routes.


## v0.12 — Daily departures carousel

The home feature is now a two-slide carousel (Catch of the Day and Run of the Day). It automatically rotates every 18 seconds when visible and not hovered or focused; manual feature selection pauses rotation, and Play resumes it. Reduced-motion preference disables automatic rotation by default.

Run of the Day draws from unique published Strava running courses with a valid distance, excluding hiking maps and segments. A deterministic seeded shuffle provides one shared selection per UTC day without repetition until the pool completes a cycle. Another run picks a random alternative; Today’s run restores the daily selection. The same selection appears in the Run directory. The existing app-first Strava links and public-page fallbacks are reused. The carousel feature registry (`dailyFeatures`) is the extension point for future features. No API credentials, backend, or scheduled jobs are needed.


## Run of the Day photos

Run of the Day now includes a scenic photo area. The app fetches a route-related image at runtime from Wikipedia/Wikimedia Commons using the route title and gateway city as lookup candidates, then caches the result in localStorage. If no image is found, the card falls back to a clean placeholder.


## v0.14 — Play

- Static LGBTQ+ travel directory at `#/play`, and `#/<IATA>/play` for all 399 inherited airport records.
- `play-destinations.json` stores public editorial listings, category discovery links, sources and selected travel-review flags. `play-listings.csv` contains named records (shared city guides can repeat across airports).
- Event calendar separates typical annual months from published 2027 dates. No live event or venue status.
- Adult venue sections are collapsed initially. Travel-review pages prioritize Spartacus, IGLTA, ILGA and Human Dignity Trust rather than local venue searches; flags are selective review prompts, not legal determinations or safe-country labels. All users should check updated country advisories.
- Daily Departures includes a culture/community Play of the Day, selected on the UTC day.
- No analytics, user account, adult-preference storage or new backend. Source links open external websites; the site and repository may be public on GitHub Pages.
- To edit content, update the JSON and run `python sync-data.py`; CSV is an export for browsing.


## v0.15 — Expanded Play hubs

303 distinct city/name listings (334 airport-level records), including 161 new distinct listings across 25 airport guides. 33 airport guides now contain named listings; all 399 pages remain. The new hub filter sorts guides with at least 10 listings by count. Directory links are research references, not guarantees of operation, hours, or admission. Event dates are published dates only when supported; other dates are planning leads. Manchester is not in the inherited airport database and was not added in this update.


## v0.16 — Wayfinding icons

The UI uses an embedded, original SVG symbol set, with consistent 24-unit line icons and readable text labels. No icon package, CDN or network requests are required. Run, Fish, Play, overview, daily features, subsection labels, search and filter controls, and common actions use the same icon vocabulary. The six future destination sections (Explore, Listen, Read, Eat, Fly, Remember) appear as non-clickable planned modules. Existing datasets, route links and navigation are preserved.


## v0.17 — Listen

All 399 airports have a Listen page with local discovery searches; 108 have named content, including 150 venue/presenter leads, 47 heritage entries and 65 festival/calendar leads (23 published date ranges). Listings are not individually live-verified; regional excursions are identified by actual city. Published dates are from organizer or association listings, except MET JAZZ TOKYO which uses JazzNode for exact dates. Filter the global calendar by month and publication status. New carousel feature rotates heritage daily. Data: listen-destinations.json, listen-events.json, listen-history.json, listen-venues.json. Destination records and global lists are separate exports; update both when editing, then run sync-data.py.

## Read / v0.18

All 399 airport pages have Read discovery links. 83 have named editorial leads across 74 destination groups. 631 distinct entries: {'author': 172, 'book': 157, 'library': 92, 'bookshop': 103, 'heritage': 96, 'quote': 11}. Public-domain quotations are short, attributed, and linked to checked texts; no quotations are invented for missing destinations. Named places and book connections are editorial leads, not all independently checked; website links do not establish current operations. Some are regional trips. Read of the Day rotates through the book collection using UTC. Edit read-destinations.json and run sync-data.py to refresh embedded data. The flat JSON and CSV are reference exports.


## Front Runners (v0.19)

Airport Run pages and the global Run directory now include IFR-listed clubs and selected researched recurring schedules. All times are local; check club announcements before attending. Directory-only entries do not imply an active schedule. Data: frontrunners.json and frontrunners.csv, embedded in index.html for offline/static navigation. The IFR directories were checked December 15, 2026. Some regional clubs require onward travel. The existing West Palm Beach DJT code is inherited and incorrect (PBI). No live availability or route access checks.


## v0.20 Front Runners schedule research

Expanded chapter schedules using official club sites, individual IFR profiles, and clearly labeled secondary sources. Rotating locations, seasonal differences, conflicting times, partial schedules and dormant clubs are explicitly identified. Confirm before joining. No invented schedules.

## v22: Saved and research

See [RESEARCH-AND-SAVED.md](RESEARCH-AND-SAVED.md) for private local bookmarks, the Research Desk, the weekly GitHub Actions source-monitor workflow and optional live source registry setup.
