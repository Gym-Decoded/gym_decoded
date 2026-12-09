# Provoz Gym Decoded (self-hosted Supabase na VPS)

Runbook k #36, #37, #39, #40 a #49. Kroky označené **[vlastník]** vyžadují přístup k VPS, účtům nebo rozhodnutí,
které v repozitáři nejsou; zbytek je ověřený v lokálním/CI prostředí.

## 1. Prostředí a konfigurace

| Proměnná (frontend, `.env.*`) | Význam |
| --- | --- |
| `VITE_SUPABASE_URL` | URL API (`https://supabase.gymdecoded.com`, lokálně `http://127.0.0.1:54321`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable klíč (veřejný); **nikdy** secret / service role |
| `VITE_APP_URL` | veřejná adresa aplikace (pozvánky, QR) |
| `VITE_SITE_URL` | produkční HTTPS adresa webu bez cesty, parametrů a fragmentu. Zapíná indexaci, kanonické URL, sitemapu a náhledy pro sdílení |
| `VITE_SUPPORT_EMAIL`, `VITE_STATUS_URL` | kontakt podpory a status stránka (zobrazí se v Nastavení a chybových stavech) |
| `VITE_STORE_URL` | adresa obchodu (`https://store.gymdecoded.com`, výchozí); vede na ni položka Obchod a staré odkazy `/obchod/*` |
| `VITE_AUTH_COOKIE_DOMAIN` | doména sdíleného přihlášení s obchodem: `gymdecoded.com`. Musí být stejná v aplikaci i obchodě; bez ní (lokálně) je cookie jen pro aktuální host – na `localhost` ji porty sdílejí |
| `VITE_AUTH_GOOGLE` | `true` až po zapnutí Google v Supabase Auth (#6) |
| `VITE_AUTH_APPLE` | `true` až po zapnutí Apple v Supabase Auth (#6); do té doby se tlačítko z Figmy nezobrazuje |
| `VITE_VAPID_PUBLIC_KEY` | až po nasazení `send-reminders` (#43) |

Vzor je v [`.env.example`](../.env.example). Testy nikdy nepoužívají produkci: integrační i E2E testy berou adresy
z [`tests/stack.ts`](../tests/stack.ts), který odmítne jinou než lokální adresu. E2E build dostává stejnou URL přes
proměnné procesu a účty vytvořené E2E testy se po doběhnutí workeru mažou.

## 2. Nasazení

### Databáze (migrace)

1. Nová změna = nový soubor `npx supabase migration new <název>`; nikdy needitovat nasazený soubor.
2. Ověřit lokálně: `npx supabase db reset`, `npm run test:integration`, `npx supabase db advisors`.
3. Vygenerovat typy (`npx supabase gen types typescript --local --schema public > src/types/database.ts`,
   `npx -y oxfmt src/types/database.ts`); CI ověří shodu.
4. **[vlastník]** Produkce: `npx supabase db push --db-url "postgresql://postgres:<heslo>@<host>:5432/postgres"`
   z počítače s přístupem k DB (ne z CI). Případně spustit soubor v jedné transakci a zapsat verzi do
   `supabase_migrations.schema_migrations` (tak byly 2026-11-20 nasazeny `streak_privacy`, `app_completion`,
   `catalog_contract`).
5. Po nasazení: `node scripts/smoke-api.mjs` s produkční URL a publishable klíčem a Supabase advisors.

Rollback: migrace jsou dopředné. Při chybě se nasadí opravná migrace; obnova ze zálohy (kap. 4) jen při ztrátě dat.

### Frontend

`npm run build` vytvoří statický `dist/`. Titulní stránka, tři stránky funkcí a stránka O aplikaci mají vlastní HTML.
Platné cesty aplikace obsluhuje `app.html`. Neznámé cesty vracejí stav 404 s dokumentem `404.html`.

**Hostinger (LiteSpeed) nebo Apache.** Nasaď celý obsah `dist/` do kořene webu (`public_html` na Hostingeru),
včetně skrytého souboru `.htaccess`. Při nasazení z Gitu ponech výstupní složku `dist`, aby se nasadil i vygenerovaný
`.htaccess`. Při ručním nasazení nahraď starý SPA fallback na `index.html` pravidly z tohoto souboru a zachovej
případná vlastní pravidla pro HTTPS a domény. Veřejné podstránky jsou nyní uložené jako soubory `.html`, proto po
nahrání odstraň z předchozího buildu složky `funkce/kaloricky-denik/`, `funkce/treninkovy-denik/`,
`funkce/statistiky-pokroku/` a `o-aplikaci/`, pokud v kořeni zůstaly. Vyprázdni případnou cache Hostinger CDN.

**Nginx.** Do stávajícího HTTPS bloku `server` vlož následující direktivy s upravenou cestou k vydání.

```nginx
root /srv/gym-decoded/dist;
add_header Cache-Control "no-cache";
include /srv/gym-decoded/dist/seo-nginx.conf;
```

Vygenerovaný soubor nahrazuje původní obecný SPA fallback. Na jiném hostingu nastav stejná pravidla podle
`seo-nginx.conf` a použij je také pro `robots.txt`, `sitemap.xml` a přesměrování alternativních adres veřejných stránek.
Po vydání ověř konfiguraci přes `nginx -t`. Hostitelská přesměrování z HTTP a případných alternativních domén směřuj
trvale na stejnou HTTPS adresu jako v `VITE_SITE_URL`.

**[vlastník]** Zvolit hosting a doménu, nastavit v Supabase Auth `SITE_URL` a povolené redirecty
(`https://<app>/potvrzeni`, `/nove-heslo`, `/nastaveni/ucet`), pak spustit smoke test prvního načtení.

### Indexace a Search Console

1. Pro produkční build nastav `VITE_SITE_URL` na skutečný veřejný HTTPS origin. Při prázdné hodnotě build
   nastaví `noindex` a sitemapu nevygeneruje. Prázdnou hodnotu používej lokálně a na náhledech.
2. Na produkční doméně ověř stav 200 pro `/`, všechny adresy z `/sitemap.xml`, `/robots.txt` a obrázek pro sdílení.
   Zkontroluj shodu kanonických URL se sitemapou, `noindex` v HTML `/denik` a `/registrace`, stav 308
   u adresy `/index.html` a stav 404 u neexistující adresy. Hostinger obsluhuje i veřejné adresy s koncovým lomítkem
   kvůli dříve uloženým přesměrováním a v obou případech uvádí stejnou kanonickou URL.
3. **[vlastník]** Ověř doménu v [Google Search Console](https://search.google.com/search-console), odešli
   `/sitemap.xml` a zkontroluj titulní stránku pomocí kontroly URL. Po získání dat sleduj indexaci, výkon vyhledávání
   a Core Web Vitals.

### Edge Functions a plánované úlohy

Funkce `analyze-meal`, `send-reminders`, `send-emails`, `purge-captures` jsou v `supabase/functions`.
**[vlastník]** Zkopírovat do `volumes/functions/` na VPS, nastavit proměnné (`supabase/README.md`, kap. Deployment),
restartovat kontejner `functions` a uložit Vault tajemství `project_url` a `service_role_key`. Bez nich cron úlohy
nic neodesílají (záměrně bezpečný výchozí stav).

## 3. Bezpečnost VPS **[vlastník]**

- Veřejně jen 443 (Kong). Postgres 5432/6543, Studio, Kong admin a Docker API nesmí být dostupné z internetu; Studio
  jen přes VPN/SSH tunel s heslem.
- TLS certifikát s automatickou obnovou; alert 14 dní před expirací.
- Rotace `JWT_SECRET`/klíčů a hesla `postgres` mimo repozitář; read-only přístup přes roli `gym_auditor`.
- SMTP (transakční e-maily Auth) s SPF/DKIM; do té doby nelze ověřit doručení potvrzení a resetu hesla (#5).

### Šablony e-mailů Auth na VPS

Šablony v [`supabase/templates`](../supabase/templates) pokrývají registraci, obnovu hesla, změnu e-mailu a opětovné ověření.
Registrace posílá kód pro `/potvrzeni` i potvrzovací odkaz. Lokální Supabase CLI používá stejné soubory z `config.toml`.

1. Do `/opt/gym-decoded/supabase-project` na VPS nahraj `supabase/docker-compose.auth-emails.yml`.
   Soubory `confirmation.html`, `recovery.html`, `email_change.html` a `reauthentication.html` nahraj do
   `volumes/auth-email-templates/` uvnitř stejného adresáře.
2. Spusť server šablon, ověř dostupnost všech souborů z běžícího `auth` a aplikuj konfiguraci.
   Server šablon nemá port zveřejněný na VPS. Přidej jeho Compose soubor i při dalších změnách této instalace.

   ```bash
   (
     set -e
     cd /opt/gym-decoded/supabase-project
     gdcompose() {
       docker compose -p supabase \
         -f docker-compose.yml -f docker-compose.caddy.yml \
         -f docker-compose.private.yml -f docker-compose.mcp-tunnel.yml \
         -f docker-compose.auth-emails.yml "$@"
     }
     gdcompose config --quiet
     gdcompose up -d --no-deps --wait --wait-timeout 60 auth-email-templates
     for template in confirmation recovery email_change reauthentication; do
       gdcompose exec -T auth wget -T 5 -O /dev/null "http://auth-email-templates/$template.html"
     done
     gdcompose up -d --no-deps --force-recreate --wait --wait-timeout 60 auth
     gdcompose ps auth auth-email-templates
   )
   ```

3. Na testovacím účtu ověř doručení, odesílatele, předmět, registrační kód a odkaz pro nastavení nového hesla.
   Při návratu k původní konfiguraci spusť `up -d --no-deps --wait auth` se čtyřmi původními Compose soubory.
   Službu `auth-email-templates` pak zastav příkazem `stop auth-email-templates` s pěti soubory.

## 4. Zálohy a obnova (#39) **[vlastník]**

Návrh cílů k potvrzení: RPO 24 h, RTO 4 h, retence 7 denních + 4 týdenních záloh, šifrování (age/GPG), kopie mimo VPS.

```bash
# role a granty (gym_auditor, gym_catalog_importer, …)
pg_dumpall --roles-only -h db -U postgres > roles.sql
# osobní data + schéma bez 38 GB surového OFF dumpu (ten se zálohuje zvlášť a méně často)
pg_dump -h db -U postgres -Fc --exclude-table-data='food_import.food_products' -f gymdecoded.dump postgres
# soubory Storage (backend file): adresář volumes/storage
tar -C volumes -czf storage.tgz storage
```

Obnovovací test: nová instance (`npx supabase start` nebo izolovaný VPS) → `psql -f roles.sql` →
`pg_restore --no-owner --role=postgres -d postgres gymdecoded.dump` → rozbalit Storage → **vypnout SMTP**, aby se
nerozeslaly e-maily → spustit `npm run test:integration` proti obnovené instanci (proměnné `SUPABASE_TEST_*`,
`SUPABASE_TEST_ALLOW_REMOTE=isolated-test-project`) a `scripts/smoke-api.mjs`. Změřit čas a disk; surový OFF dump
lze znovu načíst a katalog obnovit importerem (`supabase/scripts/catalog_import.sql`) bez zásahu do osobních dat.

## 5. Monitoring (#37)

Ověřeno v repozitáři:

- `.github/workflows/production-smoke.yml` každých 15 minut zvenku (GitHub) kontroluje veřejný web, obchod a vývojové
  prostředí přes HTTPS, Auth, veřejné API a odmítnutí neoprávněných zápisů. **[vlastník]** nastavit proměnné `SMOKE_SUPABASE_URL`, `SMOKE_SUPABASE_KEY`
  (volitelně `SMOKE_SITE_URL`) a volitelně tajemství `SMOKE_EMAIL` / `SMOKE_PASSWORD` dedikovaného testovacího účtu
  (pak se ověří i přihlášení a vyhledání v katalogu). Selhání workflow posílá GitHub notifikaci.
- S tajemstvím `STATUS_INGEST_TOKEN` ukládá každý běh výsledek po komponentách (`web`, `store`, `dev`, `auth`, `catalog`, `diary`) přes
  `record_status_checks` do `status.checks` jako historii status stránky. Běh, který server nedosáhl a nic neuložil,
  doplní další úspěšný běh z historie GitHub Actions jako výpadek (posledních 7 dní). Rotace tokenu: nový náhodný
  token do tajemství, jeho SHA-256 (hex) do `status.ingest_keys`, starý řádek smazat.

**[vlastník]** Na VPS: node exporter/netdata (CPU, RAM, disk, inody), `pg_stat_activity` (spojení, dotazy > 30 s),
`pg_stat_statements`, chyby Kongu (5xx), stav `cron.job_run_details`, backlog `private.email_outbox`, úspěch záloh;
retence logů (Docker `max-size`). Logy nesmí obsahovat tokeny ani obsah deníku – aplikace posílá jen technické chyby.
Náklady: VPS, egress a AI rozpočet (AI je vypnuté, viz #29/#30).

Runbook incidentů:

| Příznak | Kontrola | Postup |
| --- | --- | --- |
| API 5xx / smoke selhává | `docker compose ps`, logy `kong`, `rest`, `auth` | restart služby; při plném disku kap. „plný disk“ |
| Přihlášení nefunguje | `/auth/v1/health`, SMTP | restart `auth`, ověřit SMTP |
| Hledání potravin pomalé | `pg_stat_activity`, `explain` `search_foods` | zrušit dlouhé dotazy, `vacuum analyze public.foods` |
| Plný disk | `df -h`, `du -sh volumes/*` | promazat staré zálohy/logy, nikdy ne `food_import` bez zálohy |

## 6. Status stránka (#49)

Projekt `status_gym_decoded` (statický Vue web) musí běžet mimo VPS. Stav služeb ověřuje živě z prohlížeče
návštěvníka a historii za 90 dní čte přes `get_status_history` (zapisuje ji production-smoke, viz kap. 5); při
nedostupném serveru ukáže poslední uloženou historii z prohlížeče. Komponenty: web, obchod, vývojové prostředí, přihlášení, katalog/hledání,
ukládání deníku a tréninků, AI (až po aktivaci). **[vlastník]** Po nasazení nastavit `VITE_STATUS_URL`; aplikace pak
odkaz zobrazí v Nastavení, O aplikaci a v chybových stavech.

## 7. Vydání (#40)

Kontrolní seznam:

1. CI zelené: `App tests` (typecheck, build, unit, integrace, E2E desktop + mobil) a `Storybook tests`.
2. Migrace nasazené, otisk schématu shodný (ADR 001), smoke test produkce prochází.
3. **[vlastník]** SMTP, doména a hosting, právní texty v `legal_documents` (podmínky, soukromí, cookies, obchod),
   kontakt podpory, rozhodnutí o AI (#29, #30) a prodeji (`shop_settings.sales_enabled`, #48), zálohy a monitoring.
4. Ruční průchod na skutečném telefonu a desktopu: registrace → onboarding → jídlo, pití, váha → trénink →
   statistiky → přátelství.
