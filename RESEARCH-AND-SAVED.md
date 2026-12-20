# Tanner Atlas v22: Saved & Research Desk

## Saved — available immediately

Use the bookmark button on an airport overview, a daily feature, a Strava course, a named road/trail/race entry, a Front Runners club, a fish profile/spot, a Play listing, a music listing/event or literary entry. The main navigation's **Saved** page supports search, category filters, removing bookmarks and JSON backup export/import. Route links with identical Strava route IDs are deduplicated within the same destination. Favorites live only in browser localStorage, not in the public Supabase database. They persist across normal page reloads on the same origin and browser profile; clearing site data, private browsing or moving to a different device can remove or hide them. Back up to JSON and import on another device. No account or automatic cross-device sync is included. This protects potentially sensitive travel interests from public exposure, but local storage is not encrypted or private from other users of that browser profile.

## Automated source research

The initial registry has 763 unique HTTPS source URLs. The GitHub Actions workflow runs Mondays at 13:23 UTC, or manually on demand. It checks up to 80 sources per run, with never-checked and oldest checks first, using event and club priority among equally old sources. Full initial rotation takes about ten weekly runs. The job establishes normalized text fingerprints, detects changed content and extracts short date/schedule cues for manual review. It reports missing, blocked or unreadable pages without asserting closure. It honors robots.txt, uses public HTTPS only, bounded reads, and conservative per-host spacing. JavaScript-rendered pages, social sites and Strava routes are not directly scraped. No paid AI or search API is needed. It does not discover arbitrary new venues or automatically revise confirmed dates, schedules or atlas records. Treat changes as leads and verify against the official source before editing.

### Enable on GitHub (free public repository)

1. Extract the complete ZIP into your repository root, including the hidden `.github/workflows/research.yml`, `.nojekyll`, `scripts/`, `research-sources.json`, `research-report.json`, and the v21 configuration/migration files. Keep `supabase/snapshot.json` in the repository for the bundled source-registry builder. Do not commit credentials.
2. In GitHub, Settings > Actions > General, allow workflows to run and permit repository contents writes for the report. Branch protections must allow the bot's report commit, or adapt the workflow to use a pull request.
3. Open Actions > Weekly atlas research > Run workflow on `main`. Review the output and check the new `research-report.json` commit. The first run captures baselines; the second check of a source can detect changes. GitHub's scheduled workflows may be delayed or disabled after inactivity; check Actions periodically.
4. Open **Research** in the atlas. On a standard `https://OWNER.github.io/REPO/` site, the app requests the latest report directly from the repository's `main` branch so it doesn't depend on a new Pages build for each bot report commit. For a custom domain or another branch, set `researchReportUrl` in `atlas-config.js` to the public raw HTTPS report URL. It falls back to the bundled report when unavailable.
5. For a changed source, open the official page, confirm the facts, then edit the relevant `atlas_records` JSONB payload in the Supabase dashboard. The atlas picks up the change at its next load. To clear a reviewed change flag, set `acknowledged: true` for that source in `research-report.json`; future changes can flag it again. The monitor never writes to the curated database.

### Optional live source registry

Once the v21 Supabase project is deployed and seeded, set repository Settings > Secrets and variables > Actions > Variables `ATLAS_SUPABASE_URL` and `ATLAS_PUBLISHABLE_KEY` to the project URL and **publishable** (or legacy anon) key. The scheduled job then rebuilds the registry using the same read-only public snapshot API as the frontend. With neither variable set it uses the included bundled snapshot. Invalid or unavailable live data stops the job rather than publishing an incomplete report. Never use a secret/service-role key. See DEPLOY.md for the database setup.

### Run locally

```sh
python3 scripts/build_research_sources.py
python3 scripts/research_watch.py --dry-run
python3 scripts/research_watch.py --limit 5
python3 -m unittest discover -s scripts -p 'test_*.py' -v
node scripts/test-saved.cjs
python3 -m http.server 8000
```

Open http://localhost:8000/#/saved or http://localhost:8000/#/research. The first actual network run establishes baselines, not confirmed changes. Check website terms before increasing crawler cadence or scope.

## Deployment state and tests

No Tanner Atlas GitHub repository or active Supabase project was accessible when this package was created. The existing inactive `flyGriff` database was left untouched. No automated job is running yet. JavaScript parsing and isolated bookmark tests (stable identity, persistence, button state, removal and URL safety) passed; Python tests for baseline, change detection, persistent flags, and blocked/non-text sources passed. Registry dry run passed. Browser navigation was blocked by the environment, and live external source fetches and real Supabase integration have not been tested. All v21 atlas datasets are preserved.
