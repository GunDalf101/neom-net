# NEOM//NET

A cyberpunk tabletop RPG campaign operating system. Players run their characters through a futuristic HUD (**PLAYER//HUD**); the Dungeon Master runs the world from a live command center (**DM//CONTROL**). Deterministic rules automate the arithmetic; the DM keeps the final word.

> Status: **working Phase 1–4 core with Phase 5 basics**. See [What works / what is next](#what-works--what-is-next) before relying on a feature. See `docs/ARCHITECTURE.md` for the design.

## Stack

| Layer    | Tech                                                                                          |
| -------- | --------------------------------------------------------------------------------------------- |
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS 4, Zustand, TanStack Query, React Router, Lucide, React Flow (`@xyflow/react`) |
| Backend  | Node 20+, TypeScript, Express 4, Prisma 6, PostgreSQL 16, Socket.IO, Zod, JWT cookies         |
| Shared   | `@neom/shared`: domain constants, zod schemas, dice engine, derived-stat calculator, rules engine |

Monorepo with npm workspaces:

```
packages/shared     domain model, validation, mechanics, rules engine (+ vitest unit tests)
apps/server         Express API + Socket.IO + Prisma schema, migrations, seed, e2e script
apps/web            Vite React client (PLAYER//HUD and DM//CONTROL)
docs/ARCHITECTURE.md
```

## Local development

Prerequisites: Node 20+, npm 10+, Docker (for Postgres). No `.env` file is required in development; every variable has a dev default that matches `docker-compose.yml`. See `env.example` for the variables and set real values (especially `JWT_SECRET`) for anything beyond local play.

```bash
npm install                 # all workspaces
npm run db:up               # Postgres 16 in Docker on localhost:5433
npm run db:migrate          # apply Prisma migrations (creates the schema)
SEED_PASSWORD=choose-one npm run db:seed   # demo campaign + two accounts (password printed)
npm run dev                 # API on :4000 and Vite on :5173 (or the next free port)
```

Open the Vite URL printed in the terminal. Log in as `overseer` (DM) or `antonio` (player) with the seed password, or register a new account and join with invite code `NIGHTCITY`.

If you omit `SEED_PASSWORD`, the seed generates a random password and prints it once. Re-running the seed rotates it and recreates the demo campaign (other campaigns are untouched).

To create or reset any account from the command line (and optionally join it to a campaign):

```bash
npm run user:create -w @neom/server -- you@example.com yourpassword [handle] [INVITECODE]
```

Registration in the UI needs an email and a passphrase of at least 4 characters; the handle is optional and may not contain `@`.

### Scripts

| Command               | What it does                                                        |
| --------------------- | ------------------------------------------------------------------- |
| `npm run dev`         | server (`tsx watch`) + web (`vite`) in parallel                     |
| `npm run typecheck`   | `tsc --noEmit` for every workspace                                  |
| `npm test`            | unit tests (shared: formulas, dice, derived stats, graph validation, engine) |
| `SEED_PASSWORD=… npm run test:e2e` | drives the full acceptance workflow against a running server (322 checks) |
| `npm run build`       | typecheck server + production build of the web app to `apps/web/dist` |
| `npm run db:studio`   | Prisma Studio                                                        |
| `npm run db:reset`    | drop, migrate and reseed the database (destructive)                  |

### Verifying the acceptance scenario

With the server running and the database seeded:

```bash
SEED_PASSWORD=<the seed password> npm run test:e2e
```

The script logs in as DM and player and exercises: campaign access, permission denials, creating an augmentation, granting it, installing it (stats recalculate, capacity enforced), starting a session and encounter, taking damage that fires **Emergency Reflex Protocol** (automatic) and queues **Adrenaline Overdrive** (assisted), cooldown enforcement, DM approval, DM override and revert, turn-based expiry with the expiry effect, server-side skill rolls, the event log, and persistence across a fresh login.

## Deploying to Render

`render.yaml` is a Render Blueprint: one Node web service (API, Socket.IO and the built web app on the same origin) plus a managed Postgres.

1. Push the repo to GitHub, then in Render choose **New → Blueprint** and select it. Render creates `neom-net` (web service) and `neom-net-db` (Postgres) and generates `JWT_SECRET`.
2. In the service's **Environment**, set `SEED_PASSWORD` to the password you want for the demo accounts (`overseer`, `antonio`). `SEED_ON_BOOT=true` seeds the demo campaign on the first boot only; set it to `false` afterwards if you do not want the check on every restart.
3. If Render assigns a different hostname, update `CORS_ORIGINS` to match it (the web app is same-origin, so this only affects external clients).
4. Build runs `npm ci --include=dev && npm run build:render` (Prisma client + Vite build). Start runs `prisma migrate deploy` and then the server, which serves `apps/web/dist` for every non-API path. Health check: `/api/health`.

Notes: the free Postgres plan expires after 30 days and free web services sleep when idle, which also drops Socket.IO connections until the next request. Render's `NODE_VERSION` is pinned in the blueprint. Secure cookies work behind Render's proxy because the server trusts one proxy hop.

## Demo content ("NEOM//NET — Night City Protocol")

- **Antonio Ettoro**, Human Rogue // Netrunner, level 1. STR 14 DEX 18 CON 14 INT 16 WIS 12 CHA 10, 12 HP, 9 m speed. Starts with a pistol, armored trench coat (AC 16 total), netrunner deck, Tactical Boots installed, stim patches, a trauma kit and a quest datashard.
- Catalog: 10 augmentations (one per body slot), weapons, armor, tools, consumables.
- Rules: **Emergency Reflex Protocol** (automatic, once per encounter, +2 Reflex for 3 turns, Mental Strain on expiry) and **Adrenaline Overdrive** (assisted).
- The **Overclock** ability, granted to Antonio directly by the DM.
- NPCs, a planned encounter ("Alley Ambush"), an active mission, lore and a private note.
- A custom condition (**Overheated**).

## Who can change what

By default a campaign runs in **DM-controlled mode** (`playersReadOnly: true`): players view their HUD, roll dice (including DM-requested checks) and keep journal notes, while every change to the sheet, HP, conditions, cyberware, progression, currency and missions is made by the DM from DM//CONTROL or from the character's HUD while logged in as DM. The server enforces this on every mutating endpoint, and players see a read-only banner. One exception is on by default (`playersManageInventory`): players still manage their own gear in read-only mode, meaning equip, unequip, use consumables, drop, rename and move. Installing or removing cyberware, setting quantities or charges, and currency stay with the DM. The DM can switch read-only off in Settings to let players edit their own characters, with the finer-grained flags (attributes, cyberware, levelling) applying in that mode. Currency (Kamas) is DM-only in both modes. Rules in DM//CONTROL → Settings apply the moment they are changed; there is no separate Apply button.

**Sheets are private.** A full character sheet (`GET /api/characters/:id`, export, reputation) opens only for its owner and the DM; anyone else in the campaign gets a 403 and the HUD shows a "Private sheet" screen. The campaign roster (`GET /api/campaigns/:id/characters`) returns the full summary for your own characters (and for every character when you are the DM) and a **glimpse** for the rest: name, portrait, species, class, level, who plays them, a coarse health band (healthy / wounded / critical / down) and visible conditions, with no HP, AC, capacity or cyberpsychosis numbers. The Crew panel on the Character page and the campaign home roster are built from these glimpses. Explicit share links and DM hand-off links are unchanged.

**House rules baked in.** Two standard skills are renamed for the setting: Animal Handling is **Hardware Handling** (WIS) and Arcana is **Reverse Engineering** (INT); the keys stay the same so existing sheets, rules and imports keep working. Currency is **Kamas** (₭). Every character has a **cyberpsychosis** bar shown as a percentage: the threshold is proficiency bonus × level × 5 + passive Sanity + passive Augmentation (passive = 10 + the skill's full modifier), and the current load is the installed cyberware capacity cost plus any points the DM assigns from the Combat panel or the dashboard HP tab (trauma, botched installs). The threshold opens a breakdown like every other derived number.

**Hit dice.** A new character's hit die follows its class (d12 barbarian; d10 fighter, paladin, ranger; d6 sorcerer, wizard; d8 for everything else, including custom classes), matched on the first word so "Rogue // Netrunner" is a rogue. The New character form and the Identity editor both expose the die, so the DM can override it for homebrew classes. Every level is worth the full die plus the CON modifier (at least 1 HP): a new character starts with that, and changing the level adds it to max and current HP for each level gained, or takes it back from max HP for each level lost (`level.up` in the log). A character at 0 HP gains the maximum but stays down. A max HP sent together with the level, as in a sheet import, is kept as written.

**Armor class without items.** The DM can set a character's unarmored base AC (default 10) and a flat adjustment from the Combat panel on the sheet or from the HP tab of the dashboard live controls. Both show up as their own lines in the AC breakdown, and gear, cyberware and conditions still add on top. Temporary changes are better done as a DM override (Override tab), which keeps the calculated value visible.

## Security

- **Sessions**: HS256 JWT in an `httpOnly`, `SameSite=Lax`, `Secure` (production) cookie, sliding expiry.
- **CSRF**: on top of `SameSite=Lax`, every state-changing `/api` request is checked against the request's own origin or `CORS_ORIGINS` (`Origin`, falling back to `Referer`), and a request that carries the session cookie must also send the `x-neom-client` header, which HTML forms and image tags cannot add and cross-origin scripts cannot add without a CORS preflight we do not grant. The web client sends it on every call. The Socket.IO handshake rejects foreign origins the same way.
- **Rate limiting** (in-memory, per IP, fixed window): 2400 `/api` requests per minute as a safety net, 60 per minute on share and hand-off links, 20 registrations per hour, and failed logins only: 30 per 15 minutes per IP and 10 per 15 minutes per account identifier, so a whole table behind one router can still sign in. Responses carry `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` and, when throttled, `Retry-After` with a 429 body that tells the user how long to wait.
- **Passwords**: at least 10 characters, not equal to the email local part or the handle, not in a short list of the usual suspects; bcrypt cost 12. Login always runs a hash compare so missing accounts do not answer faster.
- **Headers**: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and HSTS in production.
- **Presence**: a socket that re-sends `campaign.join` counts once, so leaving always clears the online marker.

## Moving a campaign between databases

`npm run campaign:export-migration -w @neom/server -- "<campaign id or name>" [migrationName]` writes an idempotent Prisma data migration (`apps/server/prisma/migrations/<stamp>_<name>/migration.sql`) containing the campaign, its memberships, characters (with items, conditions, effects, overrides) and event log. Users are referenced by **email** and resolved when the migration runs: an existing account is reused, otherwise a claimable placeholder is created (empty password hash, cannot log in) and the first registration with that email takes it over, keeping the campaign attached. No password hashes are exported. Because every insert is `ON CONFLICT DO NOTHING`, re-running it (or applying it to the source database) changes nothing, and it ships to Render with the next deploy through `prisma migrate deploy`. The data becomes part of the repository history, so only use it for campaigns you are happy to commit; a per-campaign JSON export/import stays on the roadmap for anything sensitive.

## CI

`.github/workflows/ci.yml` runs on every push to `main` and every pull request:

1. **check**: `npm ci`, Prisma client, `npm run typecheck`, `npm test`, production web build.
2. **golden** (after check): Postgres 16 service, `prisma migrate deploy`, a drift check that the migrations match `schema.prisma`, seed, production build served by the API on :4100, `npm run test:e2e` (API acceptance), then Chromium + `npm run test:ui` (UI golden rules G1–G11 on four viewports).

To run the same locally without touching your dev data, point everything at a throwaway database:

```bash
docker exec neom-net-db psql -U neom -d neom_net -c "CREATE DATABASE neom_net_ci"
export DATABASE_URL="postgresql://neom:neom_dev_password@localhost:5433/neom_net_ci?schema=public"
npm run db:deploy -w @neom/server && SEED_PASSWORD=pw npm run db:seed -w @neom/server
npm run build -w @neom/web && PORT=4100 npm run start -w @neom/server &
API_URL=http://localhost:4100 SEED_PASSWORD=pw npm run test:e2e
WEB_URL=http://localhost:4100 SEED_PASSWORD=pw npm run test:ui
```

## UI golden rules, PWA and notifications

- `docs/UI_GOLDEN_RULES.md` is the contract every screen is held to (eleven rules, a feature coverage matrix, and the manual checklist). `npm run test:ui` runs the automated part with Playwright on phone, tablet, laptop and desktop viewports as player and DM: no page or console errors, no horizontal overflow, page landmarks present, a player action reaching the DM dashboard live, phone tap targets, portrait upload, a shared link surviving sign-in, and the manifest (with link capturing) + service worker on a production build. Run `npm run pw:install -w @neom/web` once to fetch Chromium, then `SEED_PASSWORD=… WEB_URL=http://localhost:5174 npm run test:ui`.
- The web app is an installable PWA (manifest, icons, Workbox service worker with precached shell and cached fonts). Install it from the browser menu; on iPhone use Share → Add to Home Screen.
- Push notifications: each device opts in from the HUD gear menu or the DM sidebar ("Notifications"). Owners are notified when the DM or a rule changes their character (damage, healing, conditions, items, overrides, sheet edits) while they are away from the table, and always for roll requests and sheets sent to them; the DM is notified of rule approvals waiting while away. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` in production (`npx web-push generate-vapid-keys`); development generates a throwaway pair in the OS temp dir.
- Send a sheet: the DM hands a character to a player from the live controls ("Send") or the HUD gear menu. Ownership moves, the player gets a toast and a push notification with a link, and the transfer is logged.
- Share a sheet by link: HUD gear menu → Share link (owner or DM). Anyone holding the link signs in (once per device) and lands on a read-only copy they can download or import into one of their own characters; campaign members land on the live HUD. "New link" replaces it, "Revoke" kills it. On Android (installed PWA) and desktop Chromium with link capturing, the link opens in the installed app; a browser tab on a device with the app installed shows "Open in app". iOS cannot route links into Home Screen apps.
- Sessions slide: a device that uses the app at least once every `SESSION_DAYS` (default 30) stays signed in. Deep links survive the login (and register) page.
- Portraits: tap the camera on the identity card (or drop an image) to upload. Images of any size are downscaled to 640 px WebP in the browser before upload. Owners may change their own portrait even in DM-controlled mode (DM Settings toggle); the DM can also upload NPC portraits.
- Chat: players have a direct line to the DM (chat icon or bell → Open chat) and the DM has a thread per player (sidebar "Chat with players"), with read receipts; Enter sends. Threads load 40 messages at a time and lazy-load older ones as you scroll up (`GET /campaigns/:id/messages?limit&before&peer`). The bell is a general inbox: chat messages plus everything that concerns you (missions assigned or updated, sheets handed over, DM roll requests, damage, items, overrides; for the DM, pending approvals and new members). Opening it marks messages read and stamps a per-member "seen" marker so the badge clears on every device.
- **DM//CONTROL list tooling**: every DM list (Workshop catalog, NPCs, missions, rules, event log) has the same filter bar: search, chip groups and selects with live counts, and a Clear button. The catalog adds category chips (grouped shelves with sticky headers when none is picked), rarity, sort and flags (for sale, hidden, upkeep, not in shop); NPCs filter by disposition, visibility and faction; missions by status and visibility; rules by state (enabled, disabled, unpublished changes, invalid), scope and automation; the event log by family (combat, rules, economy, gear, reputation, story, session, sheet), character, actor and visibility. With nothing selected, NPCs, missions and rules show as card grids across the page instead of a narrow list beside an empty editor.
- **Shop management** (DM): "Manage shop" on any character's Shop tab swaps the storefront for a table of every item definition. Price, stock and upkeep are edited in the row; listed and visible are one-click toggles; filters cover shelf, status (on/off the shelf, hidden, limited stock, sold out), rarity and sort. A selection gets bulk actions: list, unlist, show, hide, set stock, set upkeep and reprice by a percentage (`POST /campaigns/:id/items/bulk`). "Give" hands one to the open character for free, and "Edit" deep-links to that definition in the workshop (`/dm/workshop?item=<id>`).
- **Trackers** (custom counters on a sheet): there is no class or subclass system, so features that need their own number get a tracker the DM attaches to one character from the Character tab ("Manage trackers"): a propaganda bard's **Followers**, a ki pool, favours owed. Each has a name, icon, colour, value, optional maximum (a pool), who may change it (DM only, or the player too), a refill rule (never, short rest, long rest) and **milestones** that switch passive effects on once the count reaches them (1,000 followers: +1 Persuasion), shown in the stat breakdown like any other source. Trackers appear as rows under Inspiration with − / + and a typed value; changes go through `POST /characters/:id/trackers/:trackerId` (works in DM-controlled campaigns) and are logged with the reason and any milestone crossed.
- **Feats** (character sheet, above Abilities): a name, the level it was taken at, what it does, and optional always-on bonuses that run through the same effects as gear, so the breakdown names the feat. "Max HP per level" scales with the character (Tough). A list of common feats fills the form (`packages/shared/src/feats.ts`). Whoever can edit the sheet writes feats; bonuses need the right to edit attributes, so with "players edit attributes" off only the DM sets or removes them. Feats travel with exported and shared sheets.
- **Hacking shards**: the Neon City Hacking Shard Database (38 shards; category, class / access, level, full base effect, price in Kamas, drop chance, maximum casting slot, the upgrade text for every higher slot, and special rules) ships in the catalog and is appended at boot like the rest. It replaced the earlier 5e-equivalent spellbook: the migration removes those rows from every campaign and sheet and keeps shards the DM wrote by hand. **Spell slots convert to a RAM pool**: the DM gives a caster slots for levels 1 to 5 and each is worth its level in RAM (one level 1 and one level 2 slot = 3 RAM), spent however the player likes. A shard costs its level in RAM, or more when upcast up to its **maximum casting slot** (Ping stops at level 3); the row of the level paid for is the upgrade that applies, and a long rest restores the pool. The **DM decides who casts**: on a character's Shards tab the DM switches the role on, sets the slots per level by hand or with the "Full caster · level N" preset (the 5e full-caster table, capped at level 5), and teaches shards one by one or a filtered batch at a time (filters: category, level, class access). Only casters get the **Shards** tab, and a player without one sees no shards from the API at all. Running a shard spends its level in RAM, or a chosen higher level (`POST /characters/:id/shards/cast` with optional `slotLevel`, owner or DM, refused when the pool is short, the level is above the shard's maximum or the shard is unknown), and is logged for the table with the upgrade text; the DM's "Refill RAM" restores the pool between rests. The DM adds, edits, hides and removes shards in Workshop → Shards (`/campaigns/:id/shards`); deleting one removes it from every sheet.
- **City maps**: Neon City (WCA) and Dogtown ship as images (`apps/web/public/maps`) with every label on the artwork as a clickable location (36 and 17 pins: districts, landmarks, transit, industry, markets, ways out), each with a kind, a short line, who controls it and a description, and the five WCA gangs as drawn **zones** with their control share. A campaign receives both maps the first time its maps are read (`apps/server/src/catalog/maps.ts`; unique per campaign and versioned, so nothing is doubled and maps from an earlier release are brought up to date once); after that they belong to the DM. **Players** open the Map tab of the character sheet and read: drag to pan, scroll or pinch to zoom (pins keep their size), click a pin, a zone or a row of the searchable list, see the gang control bars, follow a bridge to the other map with one click, **ping** a spot for the whole table (live only, nothing stored), and keep a **private note** on any location (only its author ever receives it). The **crew marker** shows where the party is; the map it is on opens first. A location can be linked to encyclopedia entries and missions: they show as chips on the location, and the entry or mission shows an "On the map" chip that opens the map centred on the pin (`?loc=`, `?entry=`, `?mission=`); a viewer only sees the linked things they are allowed to see. The **DM** edits in place from DM//CONTROL → Maps or the same Map tab with **Edit** on: Add location, Draw zone (click the corners, Finish; drag corners or redraw later; colour, control %, text), Place / Move crew (or drag the marker), drag pins, rewrite, link, hide or delete locations and zones, hide a whole map, edit the map's text. Positions are percentages of the image, so everything holds at any size. API: `GET /campaigns/:id/maps` (players get published maps, locations and zones, plus their own notes), `PUT /campaigns/:id/maps/:mapId`, `PUT …/party`, `POST|PUT|DELETE …/locations[/:id]`, `POST|PUT|DELETE …/territories[/:id]` (DM only), `POST …/ping` and `PUT …/locations/:id/note` (any member); changes reach open screens live.
- Reputation (HUD **Reputation** tab): standing from −100 (hunted) to +100 (family) with Neon City and each gang (defaults: Sand Brokers, Metal Wings, Shimmer Bloods, MS 1337, Chromatic Dragons, VVZ and the Dogtown district, added once to campaigns created before it; the DM can add, rename or remove factions). Factions are ranked by how much the standing matters (largest absolute score first). The DM nudges or sets a standing with a reason, one character from their sheet or several at once from the dashboard's Reputation panel (`POST /campaigns/:id/reputation`, "Everyone" or a pick of PCs; characters already at the value are reported, not failed); every change is logged per character, shows in the player's bell and pushes when they are away. Seven tiers give the number a meaning at the table.
- Mission kinds: **Main** (amber) is the story line and cannot be refused; **Secondary** (cyan) is optional side work with **Accept** / **Decline**; **Personal** (violet) is one character's own thread, visible to that character alone, and cannot be refused. The HUD Missions tab groups them by kind and shows titles only until a row is tapped; completed and failed missions stay with the DM.
- Mission offers (secondary): a player whose character is assigned sees "The DM offers you this mission" with **Accept** / **Decline** (optional reason). Objectives stay locked until accepted; declined crew are left out of the rewards; the answer can be changed until the mission closes. Each answer reaches the DM as a bell entry and a push, and the DM mission list shows ✓ / ✗ / … per crew member.
- Mission visibility: each mission is visible to all players, to the assigned crew only, or to the DM only. Assigned players are notified (bell + push) when they are added and when a crew-only mission changes status.
- Messages and the notification bell: the DM writes to one, several or all players from the dashboard ("Message players") or to a single sheet from the live controls Comms tab. Every recipient gets their own copy with read state, a toast when connected, a push when away, and a bell in the navbar (HUD and DM//CONTROL) with an unread badge; opening it marks the shown messages read. Players can still whisper the DM.
- Hand-off by link: the DM creates a one-time link from the live controls ("Hand-off link") or the HUD gear menu. The first player to open it signs in or registers, joins the campaign if needed, becomes the owner of the sheet, and the link stops working. The read-only share link (`/s/<token>`) remains for viewing or importing a copy.
- Encyclopedia (HUD **Encyclopedia** tab, replaces Journal in the nav; notes stay under the gear menu → Notes): the DM writes NPCs, locations, items and lore, optionally linked to an NPC sheet or item definition for its portrait or icon, and publishes or hides each entry. Players browse by kind and tap a title to read it. The DM also edits it from Missions & lore → Encyclopedia.
- Change log (DM only in the HUD; players do not get the Log tab): every mutation is an append-only campaign event. Sheet edits record each field before and after; the HUD **Log** tab and the DM event history show them with a diff table.

## The shop and the economy

- **Catalog**: the DM's NEOM//NET spreadsheets (weapons & attachments v4, augments & Shimmer fusions v5, Neon City Armor Catalogue) and the Neo City GM Economy Handbook are converted into `apps/server/src/catalog/neom-catalog.json` (sources under `docs/catalog/`): 20 weapons, 60 attachments, 12 ammunition types, 8 armors, 45 augments, 15 Shimmer fusions, 32 plans, cyberware upkeep (district taxes are kept as DM reference only). The demo seed loads it; for a live campaign the DM clicks **Import NEOM catalog** (HUD Shop header or Workshop → Shop & plans). Import is idempotent by name: re-running refreshes stats and prices without duplicating or touching granted instances. When the catalog grows (a new sheet), the server appends the missing rows to every campaign that already imported it at boot, create-only, so new items reach the deployed game without a click. **Armor** carries its sheet AC formula as a `setBase` Armor Class modifier with an optional `dexCap` (0 = no DEX bonus, e.g. Riotbreaker 15 flat; Kevlar vest 13 + DEX max +2), its requirement (Juggernaut: STR 15), stealth advantage/disadvantage, resistances and speed penalties; the perks and downsides text rides along as traits.
- **Items**: weapons carry the custom damage rule (die = magazine), range, fire mode, attachment slots and compatibility tags in `ItemDefinition.meta`; attachments and ammunition are new categories (`attachment`, `ammo`); augments are cyberware whose permanent cyberpsychosis strain is the capacity cost, with the mechanical parts of each rule (skill, save, AC, speed, max HP, senses, resistances) as real effects and the full rule as a trait. Shimmer fusions sit on their own shelf with their HP penalty and downside; their permanent strain is twice that of a normal augment of the same tier. The strain table by tier is Common 5 · Uncommon 10 · Rare 20 · Very Rare 35 · Epic 50 · Legendary 75 (`AUGMENT_STRAIN`); the workshop shows the standard for the chosen tier and fills it in one click. Any workshop item can be put **For sale** with optional **stock**.
- **Buying** (HUD **Shop** tab): shelves by kind with filters (rarity, type, what an attachment fits, affordable only, sort), title-only cards that expand to the rules and a Buy button. Prices are the catalog prices, untaxed. Owners and the DM can buy; kamas are checked server-side, stock decrements atomically, and every purchase is logged. Selling works from the inventory: any uninstalled item with a price sells back at the campaign's buy-back rate (Settings → "Shop buys back at", 50% by default), one at a time or the whole stack, logged as `shop.sale`. The DM curates the shelves from the same tab: **Add items** lists every unlisted workshop item (and links to the workshop to create new ones), and each card has a DM row to set stock and base price, hide or show it to players, jump to the workshop editor, or **Remove from shop**.
- **Plans** (Shop → Plans): housing, food, transport, connectivity and antivirus from the handbook, one per kind per character; vehicles are paid once then insured and fuelled monthly; connectivity grants Hacking while held. Characters on the campaign's **dearest food plan** (Rich Diet in the handbook) have a d6 rolled for them each time the DM starts a live session: +2 to that attribute until the next session starts, shown under Active effects, in the dice log and as `diet.rolled` in the event log. Kamas live in two accounts: the **balance** (spendable: shop, plans, payday) and **savings**. When the DM ends a live session, whatever balance each character still holds is banked into savings (logged as `savings.deposit`); savings are the player's money: the owner (or the DM) moves any amount between the two from the Plans accounts box or the Currency panel (`POST /characters/:id/savings`), and the DM can also grant to savings directly. Every character has a **monthly salary** (3,000 ₭ by default; the DM sets it from the Currency panel or the month preview) that is paid net of the **district tax** of where they live (Dogtown 15%, WCA 25%, NFC 35%). The housing plan decides the district; without housing the player picks where they are registered from the Plans payday line (`POST /characters/:id/tax-district`, Dogtown by default). Like savings it is the player's own business, so it works even in DM-controlled campaigns, but it is locked for players during a live session like plans. **Housing, food, transport and connectivity are not optional** (antivirus is): players switch between plans but cannot cancel down to none, and when the month turns a character without one is billed and enrolled in the cheapest plan of that kind (Flat Room Dogtown, Noodles, Public Transport, Public Network). The DM can **sponsor** a held plan from the character's Plans tab (`POST /campaigns/:id/plans/sponsor`): a discount of 25–100% and who pays ("Arasaka covers the rent"); the bill collects the discounted price and the DM can also pass `discountPercent`/`sponsor` when subscribing a character. On the same tab the DM edits the **balance, savings and salary** in place and can **pay one character's month** (`POST /campaigns/:id/plans/bill` with `characterId`). The **Monthly outlook** shows payday, plans (sponsored and default ones marked), item upkeep and the balance after. **Upkeep**: installed cyberware costs the handbook rate for its rarity (common 25 · uncommon 100 · rare 250 · very rare 500 · legendary 1000 ₭); the DM can give any item definition its own monthly charge (Workshop → item → "Upkeep ₭ / month", shown as a ₭/mo badge in the shop and inventory), billed per unit held alongside the plans. Plans is the first tab of the Shop, and the DM dashboard's character cards link straight to that character's shop. Plans are downtime business: while a live session is running, players cannot subscribe or cancel (the DM can). The DM **turns the month** in Workshop → Shop & plans: salary lands first, then each character pays; plans they cannot afford lapse (dearest first) and unpaid upkeep applies Cyberware Malfunction. Mission payouts and gang-treasury tables land in the encyclopedia as DM-only lore.

## The hologram figure

The cyberware column of the Character page renders `apps/web/public/models/hologram.glb` with three.js as a hologram: every material is replaced by a fresnel-rim shader with scanlines, a sweeping band and a faint wireframe pass, standing on a lit platform with a turning ring and a projection beam. The figure sways slowly (still under `prefers-reduced-motion`), pauses when the tab is hidden, and the slot connector lines follow it every frame. Slot anchors are snapped to the nearest surface point of the mesh from the normalised targets in `HoloModel.tsx`, so another humanoid model works without retuning. Without the file, or without WebGL, the page falls back to the built-in SVG figure.

The shipped model is a Sketchfab fan model of David Martinez (Cyberpunk: Edgerunners) supplied by the campaign's DM for this private table; check the model's licence before using it anywhere public. Textures are irrelevant to the shader, so strip them before committing a model: `npm run model:slim -w @neom/web -- in.glb apps/web/public/models/hologram.glb` (18.8 MB → 3.1 MB for this one). The model and the Draco decoder under `/draco/` are fetched on demand and cached by the service worker for offline use.

## What works / what is next

Working and verified end to end (API tests + build):

- Accounts, campaigns, invites, roles, campaign-isolated authorization on every endpoint.
- Characters: identity, portrait upload, attributes, 18 skills with proficiency/expertise, six cyberpunk skills with ranks, saving throws, HP/temp HP/damage types with resistance math, hit dice, rests, death saves, inspiration, conditions (builtin + custom, with durations; 0 HP sets Unconscious, a third failed death save sets **Dead**, which healing does not lift: the DM unticks it or resets the death saves), calculation breakdowns for every derived statistic.
- Items: definitions vs instances, grant, equip, install/replace/remove with requirement and cyberpsychosis-threshold validation, consumables and charges, DM status changes (damaged/disabled suppress effects but keep their load).
- Cyberpsychosis and cyberware capacity are one meter: the threshold (proficiency × level × 5 + passive Sanity + passive Augmentation, moved by anything targeting `capacity`) is the capacity; the load is installed cyberware plus DM-assigned points; an install that would pass the threshold is refused.
- Inspiration is a stackable counter (− / + on the HUD, DM grant, rule and ability costs spend from it).
- DM adjustments: on any skill or cyberpunk skill the DM nudges with − / + or types the final bonus; the sheet stores a flat per-target adjustment that shows as its own "DM adjustment" breakdown line and keeps moving with attributes, proficiency and gear.
- Abilities carry passive effects (stat points, skills, saves, AC…) edited in the workshop; the DM grants and revokes abilities directly from the sheet or the live controls, and gear or conditions can still grant them through effects.
- Dice: CSPRNG, expressions, advantage/disadvantage (automatic from active effects), public/whisper/private visibility, DM roll requests with DCs, immutable roll log, death-save automation.
- Rules engine: declarative node graphs (15 triggers, 14 conditions, 12 effects, 5 flow nodes), validation (types, cycles, parameters, reachability), server-side deterministic execution with step limits and recursion guard, per-encounter/session/turn/rest cooldown scopes, timed temporary effects with expiry effects, automatic / assisted / manual modes, execution traces, simulation, versioning and publishing, DM overrides with originals preserved.
- Live play: authenticated Socket.IO rooms (campaign / DM / user), visibility-filtered pushes, presence, reconnect refetch, live sessions, encounters with initiative, turns, rounds, NPC HP (coarse for players), hidden combatants.
- Progression: abilities (direct DM grants or effects); missions with objectives and one-time reward grants; journal with private / shared / DM / lore visibility. Skill trees were removed.
- Export / import: the HUD gear menu (System → Sheet data) downloads a `*.neom.json` file with the full sheet plus item and condition lists; Import validates the file server-side and restores identity, attributes, skills, cyberpunk skills (rank + proficiency), saves, HP, speed, hit die and inspiration (the DM also restores level, XP, credits, points and adjustments). Gear and conditions are campaign-specific and are not re-created. Reset to level 1 lives in the same menu behind a confirmation.
- Cyberpunk skills (Augmentation, Reflex, Adaptability, Hacking, Sanity, Aura) carry a rank (0..campaign max) and a proficiency tile that cycles none → proficient → expertise, exactly like standard skills. Expertise on cyberpunk skills is on by default; the DM can turn it off in Settings, which caps every cyberpunk skill at single proficiency.

Not yet implemented or simplified (honest list):

- Ability use limits (`usesPer`/`maxUses`) are stored and displayed but **not enforced** server-side.
- No tactical map. Encounter model is map-ready (participants with sort order) but has no positions.
- Attack rolls use a generic `prof + max(STR, DEX)` modifier; weapon-specific attack/damage automation is not wired.
- `cond.chance` and dice amounts in rules are random at execution time; simulation shows one sample.
- Rule expiry branches evaluate their conditions when the rule fires, not at expiry time.
- Player-to-DM messaging is whisper-only; no group chat.
- Portrait images are stored as (browser-compressed) data URLs in Postgres; no object storage. Item images remain URL-only.
- No Content-Security-Policy header yet (portraits are data URLs, fonts come from Google Fonts, the hologram model is fetched at runtime); add one in report-only mode first.
- Rate limiting is in-process (fixed window per IP); a multi-instance deployment needs a shared store.
- The web bundle is one chunk (~1.4 MB minified) because the icon picker imports the whole Lucide set; split before production.

## Review note

Please read and test this code before committing or using it. AI-generated code should be treated as a draft: verify logic, check for hardcoded values, and confirm it meets your project's security standards. Known weaknesses are listed above.
