# Gym Decoded – backend

Self-hosted Supabase at <https://supabase.gymdecoded.com> (Postgres 17). Everything lives in SQL migrations
(`migrations/`, applied in order) plus a few Edge Functions (`functions/`). Generated client types are in
[`../src/types/database.ts`](../src/types/database.ts).

## Principles

- **RLS on every table.** Personal data is owner-only (`(select auth.uid()) = user_id`). Friends never read
  tables directly; they go through `get_friends()` / `get_friend_snapshot()`, which return only what the owner shares.
- **`anon` gets nothing** except the public shop catalogue, nutrient definitions, published legal documents and the
  status page history (`get_status_history`).
- **Column-level grants** stop clients from writing computed or privileged columns (prices, order status, session state,
  consent flags, streaks). Those change only through RPCs.
- **`SECURITY DEFINER` code is only in the unexposed `private` schema** and checks `auth.uid()` itself; public RPCs are
  `SECURITY INVOKER` wrappers.
- **Nutrients are per 100 g / 100 ml** in `foods.nutrients` (JSON keyed by `nutrients.code`, in that nutrient's
  display unit). Diary rows store a **snapshot for the logged amount**, so catalogue edits never rewrite history.
- Admins have `app_metadata.role = "admin"` (set with the service role; users cannot edit app metadata).

## Data model

| Area | Tables / views |
| --- | --- |
| Account & onboarding | `profiles` (public card: username, name, avatar, `invite_code` – no statistics), `profile_details` (goals ≤ 3, habits, activity, sex, age, height, time zone, recovery default 72 h, consents), `referral_codes`, `activity_days`, `login_streaks` (owner-only), `nutrition_targets` (history by `effective_from`) |
| Food catalogue | `nutrients` (Czech names, units, hierarchy e.g. *Sacharidy → z toho cukry*, EU reference intakes), `foods` (20 150 CZ/SK Open Food Facts products + system drinks + user foods; `retired_at` hides products dropped by a newer dump), `food_portions` (package / serving / piece, e.g. "1 balení (130 g)") |
| Diary | `food_log_entries` (nutrient snapshot, `counts_as_water` / `water_ml` for hydration), `food_log_groups` (composed meals as one diary row), `saved_meals` + `saved_meal_items` (*Moje jídla*), `saved_meal_totals` view, `weight_entries`, `activity_entries` (standalone activity), `food_capture_drafts` (voice / photo), `water_entries` (deprecated, read-only) |
| Training | `muscle_groups`, `equipment`, `exercises` (50 system + custom), `exercise_favorites`, `workouts` + `workout_exercises` (routines), `workout_sessions` → `workout_session_exercises` → `workout_sets` (Brzycki `e1rm_kg`) |
| Friends | `friend_requests` (accepted = friendship), `sharing_settings` (weight / energy / macros / streak, enabled for new accounts by default) |
| Settings | `reminders` (meal, water interval, workout days, daily check – created per user), `push_subscriptions`, `consent_events` + `my_consents`, `legal_documents` + `current_legal_documents` |
| Shop | `shop_collections`, `shop_products`, `shop_product_colors`, `shop_product_variants` (S–XL / UNI), `shop_catalog` view, `shop_cart_items`, `shipping_addresses`, `shop_orders` + `shop_order_items` + `shop_order_status_history`, `shop_withdrawals` (+ items), `shop_complaints`, `shop_settings`, `shop_shipping_methods`, `shop_payment_methods` |
| Internal | `private.email_outbox`, `food_import.*` (raw Open Food Facts dump, `import_runs` report, staging – not exposed), `status.checks` + `status.ingest_keys` (status page history – not exposed) |

Roles beyond the Supabase defaults: `gym_auditor` (read-only audit) and `gym_catalog_importer` (catalogue writes only),
both `NOLOGIN` until the VPS owner sets a password; see [docs/architecture.md](../docs/architecture.md).

Storage buckets (objects under `<user id>/…`): `avatars` (public URLs, no listing), `meal-captures`, `complaint-photos`.

## API by feature

All RPCs are called with `supabase.rpc(name, args)`; plain CRUD uses `supabase.from(table)`.

**Account & onboarding.** Sign-up creates the profile, details, sharing settings and default reminders (trigger on
`auth.users`; `options.data.username` / `full_name` seed the profile; the username/handle is 3–7 characters
`[a-z0-9_.]`, shortened or suffixed with digits when taken). Update onboarding answers on
`profile_details`, insert consents into `consent_events` (`terms`, `privacy`, `personalization`, cookies…),
`redeem_referral_code(code)`, `suggest_nutrition_targets()` / `apply_suggested_nutrition_targets()` (requires the
personalization consent; otherwise insert `nutrition_targets` manually), `record_activity()` on app start (streak),
`get_my_streak()`. E-mail sign-in, OTP verification, password reset and e-mail change are Supabase Auth (Google
and Apple only after the provider is configured and `VITE_AUTH_GOOGLE` / `VITE_AUTH_APPLE` is set; the sign-up
confirmation e-mail carries the six-digit code from `supabase/templates/confirmation.html`). Data export: `export_my_data()`. Account deletion:
`get_my_account_files()` lists files in batches for removal via the Storage API. `delete_my_account('SMAZAT')`
requires an active session and a sign-in within 10 minutes. It deletes the Auth user, revokes sessions, and
removes the profile (releasing the handle), workouts, diary, friendships, orders and queued emails by cascade.

**Diary.** `get_diary_day(day)` returns target, totals with all nutrients, remaining, meals, hydration and activities.
`search_foods(query, kind)`, `get_food_by_barcode(code)` (EAN-13 / UPC-A), `get_frequent_foods(kind)`, portions from
`food_portions`. `log_food(food_id, meal, quantity, servings, portion_id, days[], source, client_request_id)` (several
days at once, idempotent), `log_custom_meal(…, client_request_id)`, `log_saved_meal(id, meal, days)`; entries can be
edited only in `logged_on`, `meal`, `quantity`, `servings` (nutrients are recomputed). Hydration counts drinks logged in
ml with < 0.5 % alcohol ("Voda" and "Čaj neslazený" are system foods). Weight: `weight_entries` (`client_request_id`).
Activities: `activity_entries` (never change the energy target). Calendar: `get_diary_calendar(from, to)`.

**Voice & photo.** Upload media to `meal-captures/<uid>/…`, insert a `food_capture_drafts` row (or send only a
`transcript`), call Edge Function `analyze-meal` with `{ draft_id }`, let the user edit `result.items` (each has a
`suggested_food` match from the catalogue), then `confirm_capture_draft(id, items, meal)`.

**Training.** `save_workout(id | null, name, exercises, client_request_id)` saves a routine atomically,
`search_exercises(query, muscle_group)`, custom exercises in `exercises` (`archived_at` hides them). Live:
`start_workout_session(workout_id)`, `log_workout_set(session_exercise_id, load_kg, reps, set_number)` (idempotent per
set number), `complete_session_exercise(id)`, `pause_…` / `resume_…` / `finish_workout_session(id, aborted)`,
`get_active_workout_session()`, `get_workout_session(id)`, `get_workout_history(limit, offset)`. Overview with recovery
countdown (routine `recovery_hours` or the profile default), planned sets, length and energy: `get_workouts_overview()`.

**Statistics.** `get_weight_series(from, to)` + `weight_entries` history, `get_nutrition_stats(from, to)` (kcal per
meal, macros, target per day), `get_exercise_last_performance(muscle_group)` (*Poslední výkon*, favourites via
`exercise_favorites`), `get_exercise_e1rm_history(exercise_id)`.

**Friends.** `search_profiles(query)`, `get_profile_by_invite_code(code)` (QR / invite link), `send_friend_request(user_id)`
or `send_friend_request_by_invite_code(code)`, `respond_friend_request(id, accept)`, `cancel_friend_request(id)`,
`remove_friend(user_id)`, `get_friend_requests()`, `get_friends()`. Sharing: update `sharing_settings`,
`preview_my_sharing()`. `friend_requests` is in the `supabase_realtime` publication: the app subscribes to rows
addressed to the signed-in user (RLS applies) and polls every 60 s only as a fallback.

**Reminders.** Edit the user's `reminders` rows; register the browser in `push_subscriptions`. Delivery runs in the
`send-reminders` function (skips meal reminders when the meal is already logged and workout reminders on training days).

**Shop.** `shop_catalog` (public), `get_shop_status()` (public), cart in `shop_cart_items`, `get_cart(shipping, payment)`
(priced by `private.cart_quote` like the order; unknown methods are rejected),
`place_order(contact, 'address', 'cod', note, save_address, client_request_id, expected_total_czk)` (prices and
shipping come from the database; rejected with hint `sales_disabled` until `shop_settings.sales_enabled`, `price_changed`
when the total moved), `shop_orders` history, `get_order(id)`, `submit_withdrawal(order_id, items)` (14 days), `submit_complaint(order_item_id, description, resolution)` (24 months, photos in
`complaint-photos`). Confirmation e-mails are queued in the outbox and sent by `send-emails`. Admins change
`shop_orders.status` / tracking, which records history and queues the status e-mail.

**Status page.** `get_status_history(days)` (public) returns daily external check counts per component (`web`, `store`, `dev`, `auth`,
`catalog`, `diary`, `ai`; Prague days, max 400). `record_status_checks(token, run_id, checked_at, results, source)` is
called only by the `production-smoke` workflow with the `STATUS_INGEST_TOKEN` secret, whose SHA-256 is in
`status.ingest_keys`; `source = 'backfill'` stores a run that could not reach the server, unless that run stored
anything itself. `anon` has no access to `private`, so this SECURITY DEFINER code lives in the unexposed `status` schema.
Rows older than 400 days are deleted on write.

## Deployment

Full runbook (migrations, frontend, functions, backups, monitoring): [docs/operations.md](../docs/operations.md).

1. Apply migrations in order. All 16 versions in `migrations/` are on the VPS (last three on 2026-11-20, verified by a
   schema fingerprint against a fresh local database).
2. Copy `functions/*` to the self-hosted functions volume (`volumes/functions/`) and restart the `functions` container.
   Environment for the edge runtime:

   | Variable | Used by |
   | --- | --- |
   | `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_TRANSCRIBE_MODEL` | `analyze-meal` (any OpenAI-compatible API; AI logging stays off in the app until #29/#30 are decided) |
   | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | `send-reminders` (`npx web-push generate-vapid-keys`) |
   | `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO` | `send-emails` |
   | `ALLOWED_ORIGIN` | CORS for browser calls (defaults to `*`) |

3. Enable scheduled jobs by storing two Vault secrets (until then the cron jobs are no-ops):

   ```sql
   select vault.create_secret('https://supabase.gymdecoded.com', 'project_url');
   select vault.create_secret('<service role key>', 'service_role_key');
   ```

4. In Auth settings configure SMTP, the site URL and redirect URLs (`/potvrzeni`, `/nove-heslo`, `/nastaveni/ucet`);
   enable Google only together with `VITE_AUTH_GOOGLE=true`.
5. Fill `shop_settings` (seller, IČO, contact, returns address), product composition / manufacturer / care fields,
   publish the legal documents in `legal_documents` and only then set `shop_settings.sales_enabled = true`.

## Local stack and tests

`npx supabase start` builds an isolated database from `migrations/` and `seed.sql` (30 real OFF products with portions,
exported read-only from production). `config.toml` mirrors the production Auth settings (e-mail confirmation,
8-character passwords, secure password change) with higher rate limits for tests. `npm run test:integration` and
`npm run test:e2e` run only against this stack.

## Food data

The catalogue decision (derived CZ/SK catalogue instead of searching the 4.9 M raw rows) is recorded in
[docs/architecture.md](../docs/architecture.md). [`scripts/catalog_import.sql`](scripts/catalog_import.sql) is the
repeatable import: it loads helper functions into `food_import` (no data change) and runs in steps, each recorded in
`food_import.import_runs`:

```sql
insert into food_import.import_runs (source_name, source_version, source_sha256, scope)
  values ('openfoodfacts-products.jsonl.gz', '<dump date>', '<sha256>', 'czsk') returning id;
call food_import.extract(<run>, 20000);   -- resumable batches with commits; re-run after an interruption (psql)
select food_import.validate(<run>);       -- report; refuses a catalogue that shrank by more than 10 %
select food_import.publish(<run>);        -- one transaction: upsert by OFF code, retire missing products, portions
select food_import.rollback(<run>);       -- only if the published result must be reverted
```

Products keep their `foods.id` (upsert on `source, source_ref`); nothing is deleted, missing products get
`retired_at`; diary rows keep their own snapshot. Per-100 values are mapped to `nutrients` display units, implausible
values are dropped and g / ml are never converted into each other. The pipeline is tested on
`tests/fixtures/off_raw_sample.jsonl` (`tests/integration/catalog-import.test.ts`). `food_import.extract` has no
`set search_path` clause because PostgreSQL forbids transaction control in procedures that have one; every object it
uses is schema-qualified.

Regenerate client types after schema changes with `npx supabase gen types typescript --local --schema public` and
save them to `src/types/database.ts` (CI fails when they drift).
