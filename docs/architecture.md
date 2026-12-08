# ADR 001 – Architektura Gym Decoded na self-hosted Supabase

Stav: přijato · Datum: 2026-11-20 · Issues: #2, #9, #36, #38, #41

## Kontext

Vlastník provozuje self-hosted Supabase na vlastním VPS (`https://supabase.gymdecoded.com`). V té samé databázi leží
neveřejný import Open Food Facts (OFF) s přibližně 4,9 milionu řádků. Aplikace (Vue 3) potřebuje přihlášení, soukromý
deník, katalog potravin, tréninky, komunitu a obchod.

## Rozhodnutí

### Komponenty a tok požadavků

```
Prohlížeč: aplikace (gymdecoded.com) a obchod (store.gymdecoded.com, repozitář store_gym_decoded) – Vue 3 SPA, statické buildy
   │  HTTPS, publishable klíč + JWT uživatele
   ▼
Kong gateway (supabase.gymdecoded.com)
   ├── /auth/v1      GoTrue  – registrace, přihlášení, obnova hesla, změna e-mailu
   ├── /rest/v1      PostgREST – tabulky s RLS a RPC funkce (jediné datové API aplikace)
   ├── /storage/v1   Storage – avatars, meal-captures, complaint-photos (složka = id uživatele)
   ├── /realtime/v1  Realtime – nové žádosti o přátelství (postgres_changes s RLS)
   └── /functions/v1 Edge Functions – zatím nenasazené (viz operations.md)
   ▼
PostgreSQL 17 (jedna databáze): public (API), private (SECURITY DEFINER pomocníci), food_import (surový OFF, neexponovaný),
status (historie status stránky, neexponovaná)
```

- Aplikace mluví výhradně se Supabase API přes `@supabase/supabase-js` a publishable klíč. Žádný vlastní backend,
  žádný secret klíč v prohlížeči.
- Obchod je samostatný web `store.gymdecoded.com`; aplikace na něj jen odkazuje (položka Obchod v navigaci, staré
  odkazy `/obchod/*` přesměruje na stejnou stránku obchodu). Přihlášení je společné: session neleží v `localStorage`,
  ale v cookies `sb-<projekt>-auth-token.0..n` na doméně `VITE_AUTH_COOKIE_DOMAIN` (`gymdecoded.com`), rozdělených
  po ~3 kB ([`src/utils/auth-storage.ts`](../src/utils/auth-storage.ts), stejný soubor je v obchodě). Cookie není
  HttpOnly (čte ji JS jako dřív `localStorage`), má `SameSite=Lax` a na HTTPS `Secure`. Přihlášení i odhlášení na jednom
  webu platí pro oba; druhý web se po návratu na kartu přenačte. Starší session z `localStorage` se při prvním
  načtení přesune do cookie.
- Všechna pravidla přístupu jsou v databázi (RLS, column grants, RPC). Přímé API požadavky mimo aplikaci tedy platí
  stejná omezení; ověřuje je `tests/integration` (vlastník / přítel / cizí účet / nepřihlášený).
- Zápisy, které počítá server (nutriční snapshot, e1RM, stav tréninku, energie kardia, cena objednávky), jdou přes RPC; klient může
  měnit jen povolené sloupce. Opakované požadavky nesou `client_request_id`, takže retry nezdvojí data. RPC si nejdřív
  vezme `private.lock_client_request`, takže souběžný retry počká na první požadavek a vrátí jeho výsledek.

### Ověřený stav produkce (read-only audit 2026-11-20)

| Položka | Hodnota | Metoda |
| --- | --- | --- |
| PostgreSQL | 17.6 | `select version()` |
| GoTrue | v2.197.0, e-mail s povinným potvrzením, Google/Apple vypnuté | `/auth/v1/settings`, `/auth/v1/health` |
| Storage | 1.89.12, buckety `avatars`, `meal-captures`, `complaint-photos` | `/storage/v1/version`, `storage.buckets` |
| Edge Functions | nenasazené (`/functions/v1/*` → 404) | HTTP |
| Rozšíření | pg_cron 1.6.4, pg_net 0.20.3, pg_trgm 1.6, unaccent 1.1, supabase_vault 0.3.1, pgcrypto 1.3, pg_stat_statements 1.11 | `pg_extension` |
| Cron | `gd-send-reminders` (5 min), `gd-send-emails` (1 min), `gd-purge-captures` (denně) – bez Vault tajemství nic neodesílají | `cron.job` |
| Velikost DB | 38 GB, z toho `food_import.food_products` 38 GB | `pg_database_size` |
| Surový OFF | ~4 918 996 řádků (odhad `reltuples`, bez plného scanu; řádek = záznam dumpu, ne nutně unikátní produkt), jen PK index | `pg_class` |
| Katalog | `public.foods` 20 150 OFF produktů (20 MB), `food_portions` 21 312, mezikrok `food_import.czsk_raw` 29 681 | `count(*)` |
| Uživatelé | 0 | `auth.users` |
| Limity | `max_connections` 100, `shared_buffers` 128 MB, `statement_timeout` anon 3 s / authenticated 8 s | `pg_settings`, `pg_roles` |
| Migrace | 16 verzí, shodné se `supabase/migrations` (otisk sloupců, funkcí, politik, grantů, triggerů, indexů) | `schema_migrations` + otisk |

### Katalog: odvozený CZ/SK katalog, surový dump zůstává soukromý (#9, #38, #41)

Vyhledávání v aplikaci běží nad **odvozeným katalogem `public.foods`** (produkty prodávané v CZ/SK, ~20 tisíc), ne
přímo nad 4,9 milionu surových řádků:

- Surová tabulka má 38 GB JSON bez indexů. Trigramový index nad celým dumpem by na sdíleném VPS (128 MB shared
  buffers, Auth a deník ve stejné instanci) zabral desítky GB a minuty CPU při každé obnově; dotazy z prohlížeče by
  ohrožovaly ostatní služby.
- Uživatelé hledají české a slovenské produkty; mimo tento rozsah si mohou vytvořit vlastní potravinu.
- `public.foods` má trigramový GIN index (`search_text`), index na `barcode` a unikátní `(source, source_ref)`.
  `search_foods` vyžaduje ≥ 2 znaky, max. 100 znaků a 8 slov, vrací max. 50 řádků s deterministickým řazením
  (tie-break `id`) a offsetem ≤ 500. Anon nemá přístup, `authenticated` má timeout 8 s.
- Rozsah lze rozšířit: `food_import.import_runs.scope = 'all'` publikuje celý dump do `public.foods` stejnou
  pipeline. Předtím musí vlastník rozhodnout o kapacitě disku a indexu (odhad desítky GB).

Stabilní identita: `foods.id` se pro daný OFF kód (`source = 'off'`, `source_ref` = kód jako text včetně úvodních
nul) nikdy nemění. Import dělá upsert; produkty chybějící v novém dumpu dostanou `retired_at` (zmizí z hledání, ale
reference z deníku zůstávají). Deník ukládá nutriční snapshot, takže žádná aktualizace ani rollback katalogu nemění
historii.

Import: [`supabase/scripts/catalog_import.sql`](../supabase/scripts/catalog_import.sql) – obnovitelná extrakce po
dávkách s commitem, validace s ochranou proti zmenšení katalogu o víc než 10 %, publikace v jedné transakci, rollback
ze snapshotu. Ověřeno na izolovaném vzorku `supabase/tests/fixtures/off_raw_sample.jsonl` (test
`tests/integration/catalog-import.test.ts`). Produkční import se bez vlastníka nespouští.

### Role a přístupy

| Role | Účel | Stav |
| --- | --- | --- |
| `anon` | nepřihlášený klient: stav obchodu, katalog oblečení, publikované právní dokumenty, historie status stránky | aktivní |
| `authenticated` | přihlášený uživatel; RLS = vlastník, přátelé jen přes `get_friends()` / `get_friend_snapshot()` | aktivní |
| `service_role` | Edge Functions a cron (secret klíč jen na serveru) | aktivní |
| `gym_auditor` | read-only audit: `default_transaction_read_only`, timeout 30 s, jen katalog a import, žádná osobní data | NOLOGIN – vlastník zapne heslem |
| `gym_catalog_importer` | import katalogu: zapisuje jen řádky s `owner_id is null` a schéma `food_import` | NOLOGIN – vlastník zapne heslem |

Hesla se do repozitáře ani do issues neukládají: `alter role gym_auditor with login password '…'`.

### Prostředí

| Prostředí | Účel | Data |
| --- | --- | --- |
| Lokální / CI (`npx supabase start`) | vývoj, integrační a E2E testy | jen migrace + `supabase/seed.sql` (30 OFF produktů); testovací účty se vytvářejí a mažou |
| Produkce (VPS) | provoz | žádné testovací mutace; smoke test `scripts/smoke-api.mjs` je read-only |

### Správa VPS

Vlastník zajišťuje aktualizace OS a Supabase kontejnerů, TLS, firewall (veřejně jen 443), zálohy a obnovu,
monitoring, SMTP a přístup do Studia. Postupy a otevřené kroky jsou v [`operations.md`](operations.md).

## Důsledky

- Aplikace nepotřebuje vlastní server; nasazení frontendu je statický hosting.
- Rozšíření vyhledávání na celý OFF dump je vědomé kapacitní rozhodnutí, ne změna kódu klienta.
- Změny schématu jdou jen přes `supabase/migrations`; CI kontroluje, že `src/types/database.ts` odpovídá migracím.
