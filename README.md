# D4Nexus

A Diablo IV companion site: pick a build, mark what you own, and get the bosses to farm, in order, with the keys to bring. It also has a boss loot table, item and boss databases, a Torment optimizer, build and class pages, official news and an admin dashboard.

Next.js, TypeScript, Tailwind CSS, Postgres and Drizzle. It is an unofficial, noncommercial fan project. Diablo IV artwork and icons in it belong to Blizzard Entertainment and are not covered by any license for this code.

## Run it on your computer

You need Node 22 and Postgres (tested on 16).

```bash
npm install
cp .env.example .env.local      # then fill in the values
npm run db:migrate              # creates the tables
npm run data:publish            # loads the bundled data as version 1
npm run dev                     # http://localhost:3000
```

Without `DATABASE_URL` the public site still works from the bundled data files. Admin, news updates and email need the database.

## Hosting

The site runs on Vercel (project `d4nexus`, team `d4-nexus`) at https://d4nexus.vercel.app, with a Neon Postgres database added through Vercel. Every production build runs `scripts/deploy-setup.ts`, which updates the tables and loads the bundled data only if nothing is published yet.

To host your own copy:

1. Import the repository in Vercel and add a Postgres database from the Storage tab. It sets `DATABASE_URL`.
2. In Vercel, set `NEXT_PUBLIC_SITE_URL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` and `CRON_SECRET` for Production, then redeploy.
3. In the GitHub repository settings, under Secrets and variables > Actions, add the secrets `DATABASE_URL` and `CRON_SECRET`, and the variable `SITE_URL` (your site's address, no slash at the end).
4. Open `/admin` and sign in.

## What updates by itself

| What | How often | Where it runs |
| --- | --- | --- |
| Game data (items, stats, skills, Paragon) | Every 6 hours | `.github/workflows/sync-game-data.yml` |
| Official news, patch-note links, due email digests | Every 30 minutes | `.github/workflows/news.yml` |
| News fallback | Once a day | `vercel.json` |

GitHub can start scheduled runs late, and pauses them after 60 days without activity in a public repository.

These do **not** update by themselves, because no source allows automated import: build listings and gear, boss loot pools, boss keys, and season details. Edit them in `/admin` or in `data/curated`, then run `npm run data:publish`. When a patch changes something a build uses, the build is marked for review. Recommendations never change on their own.

An update that fails validation, or that drops too many records, is rejected and the last good version stays live. You can roll back to any version in `/admin/versions`.

## Where the data comes from

| Source | Used for | Access |
| --- | --- | --- |
| [DiabloTools/d4data](https://github.com/DiabloTools/d4data) | Item stats and powers, skill trees, Paragon boards, mercenaries, War Plans | Public repository, automatic |
| [Blizzard news](https://news.blizzard.com/en-us/diablo4) | Titles, dates, short summaries and links | Public page, automatic. Article text and images are never stored |
| [Icy Veins](https://www.icy-veins.com/d4/) | Boss pools and build facts | Entered by hand with credit and links |
| D4Builds | Nothing imported | No public API or import permission |

Blizzard does not publish drop rates, so every farming recommendation is an estimate and labelled as one.

## Import builds by hand

Go to `/admin/data`, paste JSON or upload a file, and confirm that you have permission to use it. One build or a list of builds both work:

```json
{
  "id": "my-rogue-build",
  "name": "My Rogue Build",
  "classId": "rogue",
  "season": 16,
  "phase": "endgame",
  "tier": "A",
  "activities": ["boss", "speed"],
  "creator": "Creator name",
  "sourceId": "my-source",
  "sourceUrl": "https://example.com/the-original-guide",
  "updatedAt": "2026-12-20",
  "detail": "guide",
  "variants": [
    {
      "id": "main",
      "name": "Main",
      "skills": ["rogue-flurry"],
      "gear": [
        {
          "slot": "helm",
          "itemId": "cowl-of-the-nameless",
          "requirement": "required",
          "affixes": [{ "text": "Maximum Life", "greater": true, "priority": "high" }]
        }
      ]
    }
  ]
}
```

Variants can also hold `runes`, `skillAllocation`, `skillOrder`, `paragon`, `mercenaries`, `warPlans` and `notes`. The full shape is `Build` in `src/lib/types.ts`. Ids are the last part of each page's address, and unknown ids are rejected.

## Add a licensed build feed later

`src/lib/sources/index.ts` defines `BuildFeedAdapter`, the shape a licensed feed must provide. No feed is connected, so nothing calls it yet. To add one, implement the adapter, register the source there, and pass its rows through `ingest()` in `src/lib/pipeline/publish.ts`, which validates, compares and versions them.

## Email

Password reset emails and the news digest use the same sender. Set one of these in Vercel, then redeploy:

- **Gmail, no domain needed:** turn on 2-Step Verification for the Google account, create an [app password](https://support.google.com/accounts/answer/185833), and set `GMAIL_USER` to the address and `GMAIL_APP_PASSWORD` to that password. Players see the address, so use one made for the site. Gmail limits how many messages an account can send a day.
- **Resend:** `RESEND_API_KEY`, and `DIGEST_FROM` with an address on a domain you verified there.
- **Any other mail server:** `SMTP_URL` such as `smtps://user:password@mail.example.com:465`, and `DIGEST_FROM`.

Then press "Send me a test email" in the admin dashboard.

## Email digest

Sign-up stays hidden until email is set up. Readers must confirm by email before anything is sent.

## Player accounts

Accounts are optional and need only the database. Players pick a username and password, and may add an email to sign in with. Password reset emails switch on once email is set up. Until then nobody, including you, can recover a forgotten password.

Progress is saved in the browser first and synced to `account_progress`. When two devices change it, `src/lib/tracker.ts` merges them against the last copy both had, so nothing is lost and removals stay removed.

An account can also open the admin dashboard. Sign in to the account, open `/admin` with the admin password once, and press the button under "Accounts with admin access". Any admin can remove it there. The first account given access is marked as the owner and shows a gold crown next to its name.

Profile pictures are an official portrait or an upload. Uploads are redrawn as 256 px WebP files and kept in `account_pictures`.

## Community

Channels are listed in `src/config/community.ts`, and every class gets a chat of its own. Only admins can start threads in a channel marked `staff`. Anyone can read. Posting needs an account and is rate limited.

Admins can remove, pin and lock from a post's menu. `/admin/community` holds reports, blocked accounts and removed posts, which can be put back.

## Game icons

`npm run icons:sync` gives every class, skill, skill upgrade, item, key and mercenary skill its game icon. It saves local copies in `public/icons`, writes the registry `data/generated/icons.json` (entity, game ID, source address, checksum), and lists everything still missing with the reason. Admins can read the same list at `/admin/icons`. Downloads are cached in `.cache/icons`, and an icon that already works is never dropped because a source is down.

The 6-hour game data workflow runs it too, so a new season's items get icons once the sources have them. The files reach the live site with the next deployment.

- `data/curated/icon-rules.json` holds the exceptions: `use` picks an exact file for an entity (a web address, or an icon you supply in `art-src/icons/`), `skip` blocks a wrong one, and `shared` lists entities that really share a picture. Any other picture used twice is rejected.
- `data/curated/aspect-types.json` says which Codex of Power type an aspect belongs to. Aspects show the icon of their type, not one of their own.

These are Blizzard's game files, collected by fan sites. Blizzard has not licensed them to this project and can ask for their removal. To take them all down, delete `public/icons`, `data/generated/icons.json` and replace `data/generated/icon-index.json` with `{}`. The site then falls back to official images and lettered tiles.

## Artwork

`data/curated/art.json` lists every official image, the Blizzard article it came from, and which part is used for which boss, class, item or page. `npm run art:build` downloads and crops them into `public/art`. Anything without an entry shows a neutral placeholder.

To swap a background, put the file in `art-src/press/` and point its entry at the file, for example:

```json
{ "file": "art-src/press/rogue.webp", "source": "https://blizzard.gamespress.com/Diablo-IV-Launch-Press-Kit", "title": "Rogue_01.png", "uses": [{ "art": "class:rogue/wide", "box": [0, 0, 4096, 1152], "subject": 0.48 }] }
```

`subject` is where the character stands, from 0 (left) to 1 (right), and phones get a crop around it. Remove the old `class:rogue/wide` use, run the build, and adjust the focus point in `src/config/backgrounds.ts` if the subject is cut off. Blizzard's fansite terms cover noncommercial use only, so don't run ads on the site.

## Rename the site

Change the name, tagline and logo in `src/config/site.ts`, and the icon in `src/app/icon.svg`. Colors are at the top of `src/app/globals.css`.

## Checks

```bash
npm run typecheck && npm run lint && npm test
npm run build && npm start      # then, in another terminal:
npm run test:e2e                # needs Chrome
npm run test:e2e:accounts       # same, and creates and deletes accounts
npm run test:e2e:admin          # writes to the database, so use a test one
```

If your network needs a proxy, start Node with `NODE_USE_ENV_PROXY=1` so the news check can use it.
