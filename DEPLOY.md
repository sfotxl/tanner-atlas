# Tanner Atlas v21 — Supabase backend

This version uses the complete v20 data from the ZIP, split into 2,711 editable Postgres records. It preserves the existing static UI and all 11 datasets. It is deployment-ready, not yet deployed.

## 1. Create a Free Supabase project

At https://supabase.com/dashboard create a separate project called `tanner-atlas` in a Free organization with available project capacity. Choose a nearby region. Keep your database password private. Free projects may pause after inactivity; the website will use the bundled v20 data if the API is unavailable.

## 2. Create and seed the database

In SQL Editor, run `supabase/01-schema.sql`. Then choose one import method:

- **Dashboard:** Open Table Editor → `atlas_records` → import CSV and select `supabase/atlas-records.csv`. The supplied columns are `collection`, `record_key`, `position`, and `payload`; `updated_at` has a default. If the dashboard import rejects JSONB or size, use the SQL method below. Do not run both import methods unless needed.
- **SQL Editor:** Run `supabase/02-seed-all.sql`. If the editor has trouble with the large script, run the 19 files under `supabase/seed-parts` in numeric order. Seeds skip existing keys and will not overwrite edits.
- **psql:** Connect using the database connection string from your project's Connect dialog, keeping the credentials local, then run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/01-schema.sql` and `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/02-seed-all.sql` from the extracted project root.

Run `supabase/03-verify.sql`. A clean import should report the following totals:

| Collection | Rows |
|---|---:|
| airports | 399 |
| catches | 100 |
| fishDestinations | 399 |
| fishing | 9 |
| frontRunnerClubs | 96 |
| listenDestinations | 399 |
| listenEvents | 65 |
| listenHistory | 47 |
| playDestinations | 399 |
| readDestinations | 399 |
| runDestinations | 399 |
| Total | 2,711 |

## 3. Connect the website

From the project's Connect dialog or API Keys settings, get the project URL and **publishable** key (`sb_publishable_...`; a legacy anon key is also supported). Edit `atlas-config.js` accordingly. Never use a secret key, service-role key, database password or access token in a public repo. The public Data API must be enabled.

```js
window.ATLAS_CONFIG = {
  supabaseUrl: "https://YOUR-PROJECT-REF.supabase.co",
  publishableKey: "YOUR-PUBLISHABLE-KEY"
};
```

Serve the extracted directory via a local HTTP server to test (for example `python -m http.server 8000`). Visit `http://localhost:8000`. Check the status above the footer: `Live database` means the frontend received a complete compatible snapshot; `Bundled edition` means it is using fallback data. The API request has an eight-second timeout.

## 4. Publish via GitHub Pages

Commit the extracted files, including `.nojekyll`, `index.html`, `atlas-config.js` and `atlas-data.js`, at the root of your GitHub Pages repository. The `supabase/` directory and CSVs are migration/source assets and need not be published. If deploying from a public repository, remember everything committed there is public. Do not include any personal flight records or sensitive data in this public backend. Pages can keep serving the existing address.

## Editing guides

Use the Table Editor to filter `atlas_records` by `collection` and `record_key` and edit the JSONB `payload`. Most destination guides use the airport code as their key. One row represents one complete airport/module guide, not one venue; nested listings can be edited in that row. The airport and catch collections also use stable keys; other arrays retain their original ordering through `position`.

For example, inspect the Houston running guide:

```sql
select payload from public.atlas_records
where collection = 'runDestinations' and record_key = 'IAH';
```

All 11 collections are fetched together at startup with `GET /rest/v1/rpc/atlas_snapshot`. Reload the site after editing. This version does not automatically scrape source websites, push real-time updates to open tabs, or synchronize repeated venue/event references in different datasets. When editing a shared event or shared city listing, update the corresponding duplicate entries as appropriate. If adding a new airport, add the accompanying five destination guide records as well. If a data response is incomplete or unavailable, the bundled snapshot is used instead of mixing partial versions.

## Security and operations

RLS and database grants allow anonymous/authenticated users to SELECT public atlas data only. No public INSERT, UPDATE or DELETE grants/policies are created. Writes are made through the authorized Supabase dashboard or trusted server-side tooling. The snapshot RPC uses invoker privileges. Do not place personal records in `atlas_records`. Public reads are intentional. The snapshot is about 2.8 MB uncompressed; monitor free-tier egress. This design does not yet include an admin UI, a revision cache, automated source research, or a scheduler. All database inputs are trusted editor-managed content; don't grant untrusted people write access.

## Verification

The 11 datasets were extracted from the v20 ZIP. A CSV export/import round-trip reconstructed the same JSON objects. JavaScript parsed successfully. Simulated Data API tests covered successful responses, invalid responses, API errors, unconfigured mode, and rejection of secret keys. Live Supabase SQL execution and real browser integration are not verified; browser automation was blocked by the environment. No project has been provisioned and no public deployment has occurred.

## v22 additions

Follow [RESEARCH-AND-SAVED.md](RESEARCH-AND-SAVED.md) to enable the scheduled source monitor and use the local Saved collection.
