# DevPet 🥚

> A Tamagotchi-style virtual pet that stays alive only if you keep coding.

Adopt a pixel pet, then feed it every day by solving a mini coding question or pushing a
GitHub commit. Feeding fills its belly, earns XP and extends your streak. Skip too many
days and its mood and health drop. If health hits zero, it ends up on the public Graveyard.

![Pet screen](docs/screenshots/pet.png)

| Landing | Adopt | Daily DSA |
| --- | --- | --- |
| ![Landing page with the dog, cat and owl](docs/screenshots/landing.png) | ![Choosing a species](docs/screenshots/adopt.png) | ![A LeetCode-style DSA question](docs/screenshots/feed.png) |

| Share card | Live feed | Phone |
| --- | --- | --- |
| ![1000x1500 shareable pet card](docs/screenshots/card.png) | ![Real-time activity feed](docs/screenshots/live.png) | ![Pet screen on a phone](docs/screenshots/mobile.png) |

Screenshots are regenerated with `node tools/screenshots.mjs` while the dev servers run.

## Status

| # | Feature | Status |
| - | --- | --- |
| 1 | Auth (register/login/logout), pet adoption, decay-on-read stats | ✅ Done |
| 2 | Pet screen: animated sprite, condition effects, countdowns, streak | ✅ Done |
| 3 | Daily LeetCode-style DSA questions (92, daily goal 1-5, weekly themes) + seed script | ✅ Done |
| 4 | GitHub OAuth + commit feeding (capped per day) | ✅ Done |
| 5 | Evolution & forms, public Graveyard and leaderboard | ✅ Done |
| 6 | Shareable 1000×1500 pet card (html-to-image) | ✅ Done |
| 7a | Stretch: Socket.io live activity feed | ✅ Done |
| 7b | Stretch: shared pets between friends | ✅ Done |
| 7c | Stretch: "Your pet is hungry" email reminders | ✅ Done |

## Look & feel

Retro 8-bit, Game Boy-era styling throughout: a small muted palette (CRT off-white paper,
moss green, rose, sky, butter, plum), *Press Start 2P* for headings and UI with *VT323* for
body text (self-hosted), stepped pixel borders with hard drop shadows (no rounded corners, no blur),
chunky 10-segment stat bars, 8-bit buttons that sink into their shadow when pressed, and a
faint scanline overlay. The tokens live in `client/tailwind.config.js` and the `.pixel-*`,
`.card` and `.btn` utilities in `client/src/index.css`.

### Pets and sprite art

Species are **dog, cat and owl**. The list the API accepts is `SPECIES` in
`server/src/config/petConfig.js`, and the display labels are in `client/src/utils/species.js`.

Pet art is supplied as sprite sheets in `client/public/sprites/<species>/<stage>.png`
(one horizontal strip of square frames, animated with CSS `steps()` and
`image-rendering: pixelated`). See [client/public/sprites/README.md](client/public/sprites/README.md)
for the format. Until a sheet exists, the UI shows a "no art yet" placeholder. The current sheets are built from
`art/devpet-sheet.webp` (plus the cat and owl baby/teen drawings in `art/generated/`) by
`tools/build_sprites.py` (needs Python + Pillow). Every species has its own drawing for each stage.
Every hatched cat stage, the dog and owl babies and the owl adult use real 8-frame SpriteCook
animations; the rest (eggs, dog teen/adult, owl teen, special forms) use a gentle procedural idle loop.

### Pet screen

The server adds a `condition` to every pet it returns, checked in this order:
**dead → starving** (hunger 0) **→ hungry** (hunger < 30) **→ sad** (mood < 30) **→ happy**
(hunger and mood ≥ 70) **→ content**. Thresholds are `CONDITION` in `petConfig.js`. It also
returns countdowns (`hoursUntilHungry`, `hoursUntilStarving`, `hoursUntilDeath`) so the UI can say
"Hungry in 9h" or "Runs out in 2d 2h".

The client maps each condition to a badge, a speech bubble (eggs get a narration line instead),
a CSS effect and a sprite speed (`client/src/utils/petMood.js`): happy pets hop, sad ones fade,
starving ones shiver in grey and move slowly. Between 22:00 and 07:00 local time a happy, content
or sad pet falls asleep: dimmed, slowed and with floating Z's. (In dev, `/pet?night=1` or
`?night=0` forces it.) All animation stops when the OS "reduce motion" setting is on.

Optional per-state art is picked up automatically: `dog/baby-sleeping.png` is used for a
sleeping baby dog when it exists, and the plain `dog/baby.png` otherwise.

### Feeding: daily DSA questions

The bank has **92 LeetCode-style DSA questions** across 17 topics (arrays & hashing, two
pointers, sliding window, stacks & queues, binary search, linked lists, trees, graphs, heaps,
DP, recursion & backtracking, bit tricks, sorting, Big-O). 77 of them are about the key idea
behind a real LeetCode problem and link to it, so after answering you can go and solve it for real.

- **Daily goal, chosen by the user.** Adoption asks "How many questions a day?" (1-5, default 1)
  and it can be changed any time in Settings (`DAILY_GOAL` in `petConfig.js`). The quiz shows
  "Question 2 of 3" and moves on with **Next question** until the goal is met.
- **One attempt per question.** A correct answer feeds the pet fully (+20 XP, +40 hunger, +25 mood,
  +10 health); a wrong one gives a smaller snack (+5 XP, +20, +10, +5) and shows the
  explanation. The day's first answer counts towards the streak. Rewards are `FEEDING` in
  `petConfig.js`; the cap of 5 a day keeps the quiz from being farmed for XP.
- **Questions are picked per user, per day, per question slot**, deterministically, from questions
  they haven't answered yet, so reloading never changes them. Answers are never sent before
  they're given, and the database allows one answer per slot per day (unique index).
- **A new theme every week.** Each Monday-to-Sunday week (user's timezone) features one theme
  (`server/src/config/weeklyThemes.js`), and daily questions come from it first, so each week
  feels like a fresh batch: Arrays & Hashing → Two Pointers & Sliding Window → Stacks & Queues →
  Searching, Sorting & Big-O → Linked Lists → Trees → Graphs & Heaps → DP, Recursion & Bits.
- **Scheduled releases.** A question can have `availableFrom: '2026-12-07'`; it stays hidden until
  then, so a new weekly batch can be added ahead of time and unlocks by itself. New questions go in
  `server/src/data/problemsMore.js` (or `problems.js`); the server seeds missing ones on every start.
- **Days follow the user's timezone.** The browser sends its IANA timezone at sign-up and login,
  so "today" and streaks reset at the user's own midnight, not UTC's. A streak survives until
  the end of the day after the last feeding; after that it reads as 0 (the best streak is kept).
- **LeetCode bonus (honour system).** After answering a question that is linked to a LeetCode
  problem, an "I solved it on LeetCode" button adds a small extra meal (+10 XP, +15 hunger,
  +15 mood, +5 health), once per day. LeetCode has no official API and blocks automated
  requests, so DevPet can't verify the solve; the reward is kept small for that reason.
- **The database enforces one feeding per source per day** (unique index on user, source and
  day), so two simultaneous requests can't both count.
- **Daily job:** `node-cron` runs at 00:05 UTC (and once at startup) to mark starved pets dead and
  reset lapsed streaks. Reads never depend on it.

Questions live in `server/src/data/problems.js`. The API seeds any missing ones on startup;
`npm run seed --prefix server` does the same against a real `MONGO_URI`.

### Feeding: GitHub commits

Users connect GitHub from the pet screen (OAuth, linked to their existing DevPet account), then
press **Check commits**. DevPet searches GitHub for their commits made *today* in their timezone
and feeds the pet for each new one: +5 XP, +10 hunger, +8 mood, +3 health per commit, **up to 4
commits a day** (`GITHUB_PER_COMMIT` / `GITHUB_DAILY_COMMIT_CAP` in `petConfig.js`). Commits past
the cap are still recorded (with message and time, for evolution forms) but earn nothing, so
commit spam can't farm XP. Re-checking never pays twice for the same commit. A day with commits
counts towards the streak.

- **No webhooks:** polling on demand, rate-limited to 10 checks per user per 10 minutes.
- **Public data only:** the OAuth request asks for no scopes, and GitHub's commit search only
  covers the default branch of public repositories. Private-repo commits don't count.
- **Security:** a random `state` in an httpOnly cookie protects the OAuth round trip against
  CSRF, and the access token is stored AES-256-GCM encrypted (`TOKEN_ENCRYPTION_KEY`) and never
  sent to the browser.
- **Races:** one GitHub feeding record per user per day, saved with optimistic concurrency, so two
  overlapping checks can't both add the same commits.

#### Setting up GitHub sign-in

1. Go to **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**
   (https://github.com/settings/developers).
2. **Homepage URL:** `http://localhost:5173`. **Authorization callback URL:**
   `http://localhost:5173/api/github/callback` (through the Vite proxy, so the login cookie works).
3. Copy the **Client ID**, generate a **client secret**, and put both in `server/.env`:
   ```
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   ```
4. Restart the API. The GitHub card appears on the pet screen; without these values it stays hidden.

For production, register a second OAuth App with your deployed URLs and set
`GITHUB_CALLBACK_URL`, `CLIENT_ORIGIN` and `TOKEN_ENCRYPTION_KEY`.

### Evolution and special forms

Pets grow with **total XP**: egg → baby at 30, teen at 150, adult at 400 (`EVOLUTION_XP` in
`petConfig.js`), roughly day 1, week 1 and week 3 of daily feeding. Every meal, from any source,
runs the same check (`applyMeal` → `evolutionService.evolve`), and pets never evolve backwards.
The pet screen shows an XP bar towards the next stage, and the feeding that causes an evolution
announces it.

On becoming an adult, a pet gets a **special form** based on its owner's last 30 days
(`FORM_RULES`), checked in this order:

| Form | Habit |
| --- | --- |
| Debugger | ≥ 40% of commit messages mention fix/bug/debug/hotfix/patch/issue (min. 5 commits) |
| Night Owl | ≥ 50% of commits made 22:00–04:59 in the owner's timezone (min. 5 commits) |
| Clean Coder | correct daily answers on ≥ 10 days |

The form is decided once. A pet matching none stays a plain adult. Form art lives at
`sprites/<species>/<form>.png`. The character sheet has Coder (dog), Night Owl (owl) and
Debugger (cat); other combinations show the adult sprite with a form badge.

### Public pages: Graveyard and Leaderboard

`/graveyard` and `/leaderboard` work without logging in. The Graveyard lists dead pets (newest
first, 20 per page) as greyed-out memorials with how long they lived. The Leaderboard ranks the 20
longest streaks of all time, with each player's current streak and living pet. **Emails are never
exposed:** people show as their GitHub `@username` if they connected GitHub (the GitHub card says
so), otherwise as an anonymous `coder-xxxx` handle.

### Shareable pet card

**Share card** on the pet screen opens `/card`: a 2:3 "My pet" card in the same pixel style, with
the pet's sprite, name, species, stage and form, the three stat bars, current and best streak, XP
and age. **Download PNG** renders it in the browser with
[html-to-image](https://github.com/bubkoo/html-to-image) at exactly **1000×1500**. On phones that
support it, **Share** opens the native share sheet with the image attached.

- The card is laid out at its real export size in fixed pixels (`client/src/components/PetCard.jsx`),
  so the PNG looks the same on every device; the on-screen preview is just scaled down.
- The sprite is captured as a still frame, so the export doesn't depend on where the idle loop is.
- html-to-image is loaded only when a card is drawn, so it isn't in the main bundle.
- The pixel fonts are self-hosted from npm (`@fontsource/press-start-2p`, `@fontsource/vt323`)
  rather than Google Fonts. Same-origin fonts embed reliably in the PNG, and the app makes no
  third-party font requests.
- The card never includes the email; it shows the GitHub @username only if connected.

### Live activity feed (Socket.io)

`/live` is a public, real-time stream of adoptions, feedings (daily DSA, LeetCode bonus, GitHub
commits), evolutions and deaths. The page loads recent history from `GET /api/feed`, then receives
new events as they happen over Socket.io, with a LIVE / Reconnecting indicator.

- **Recording:** `activityService.recordActivity` is called from the services that adopt, feed
  and bury pets. It saves an `Activity` and broadcasts it. Events store display data only (public
  name and pet summary, never emails), and a TTL index deletes them after 7 days.
- **Never in the way:** recording failures are logged, not thrown, so the feed can't break the
  feeding that triggered it.
- **Broadcast-only socket:** clients only listen; the server handles no client messages. In dev
  the websocket goes through the Vite proxy (`/socket.io`), so it's same-origin.
- **Scaling note:** one API process broadcasts to its own viewers. Running several instances would
  need a Socket.io adapter (e.g. Redis) so events reach every instance's viewers.

### Shared pets

A pet's owner can invite **up to 3 friends** to look after it with them. **Invite a friend** on the
pet screen gives an 8-character code (no look-alike characters such as 0/O or 1/I) and a
`/join/CODE` link, valid for 48 hours. Someone without an account who opens the link is sent through
sign-up and lands back on the join page with the code filled in.

- **Co-op feeding:** every keeper's daily question, LeetCode bonus and GitHub commits feed the
  shared pet, so a pet with active friends grows faster. Streaks stay personal. Whoever's meal
  makes it an adult decides its form from their habits.
- **One living pet per person,** owned or shared, enforced by the database: a unique index on
  `owner` and a unique multikey index on `keepers` (both only for living pets). Joining is a
  single atomic update, so two people can't both take the last spot.
- **Leaving:** keepers can leave (and then adopt their own pet); the owner can remove keepers.
  If the pet dies, it dies for everyone.
- **Privacy:** friends see each other as @username or `coder-xxxx`, never by email. Joining
  shows in the live feed, and the leaderboard shows each person's shared pet.
- **Brute-force protection:** the join endpoint is rate-limited like login (20 tries per
  15 minutes), against about 850 billion possible codes.

### Email reminders

An hourly job (`node-cron`) emails every keeper of a **Hungry** or **Starving** pet: **at most once a
day per person, and only between 09:00 and 21:59 in their own timezone** (`REMINDERS` in
`petConfig.js`). The email is in the same retro style, shows live stats and a countdown ("starving in
about 8 hours"), and links straight to the daily question.

- **Opting out:** reminders are on by default. Turn them off on the **Settings** page, or with the
  unsubscribe link in every email. That link is a signed HMAC token that needs no login, can't be
  forged and can never act as a session. It also supports one-click unsubscribe (RFC 8058
  `List-Unsubscribe-Post`), which Gmail shows as its own button.
- **No duplicates:** before sending, the job claims "today" for the person with one atomic
  update, so even several server instances send one email at most. A failed send releases the
  claim, so the next hour retries.
- **Safe content:** pet names are user input and are HTML-escaped in the email.
- **Sending:** set `SMTP_URL` (any provider) and `MAIL_FROM`. **In development without SMTP, emails
  are saved, not sent:** each one is written as `.html` + `.eml` to `server/.outbox/` (gitignored), so
  you can open exactly what would have gone out. Production without `SMTP_URL` logs a warning and
  doesn't schedule reminders.

## Security

Checked against a common list of attacks people try on vibe-coded apps. Each one has a test in
`server/tests/security.test.js` that actually attempts it (plus `client/src/components/components.test.jsx`
for script injection).

| # | Attack | How DevPet stops it |
| - | --- | --- |
| 1 | Type `/admin` | There are no admin routes or roles to find. Unknown paths return 404. |
| 2 | Change the ID in the URL | No route takes another user's or pet's id for reading. Everything is looked up from the logged-in session (`/pets/me`), and the one id-taking route (removing a keeper) only works on your own pet. |
| 3 | API key in the browser | Secrets (`JWT_SECRET`, GitHub client secret, SMTP) exist only on the server. The GitHub access token is AES-256-GCM encrypted at rest and never sent to the browser. Password hashes are never returned. The client bundle was scanned for secrets. |
| 4 | Edit the price | The server decides every reward. Unknown fields in requests are stripped by zod, so sending `xp`, `stage` or `reward` does nothing. GitHub commits are fetched by the server, never taken from the request. |
| 5 | Order −1 items | Every number is range-checked (`answerIndex` must be a whole number within the options, `page` ≥ 1). |
| 6 | Fake a payment | There are no payments. Feeding comes from server-checked answers or server-fetched commits. The one exception is the LeetCode bonus, a deliberately small honour-system reward (LeetCode has no official API). |
| 7 | Redeem it 100 times | One-time rewards are enforced by unique database indexes (one feeding per source per day), optimistic locking for GitHub syncs, and atomic updates for invites and reminders. Tested by firing 10 identical requests at once: exactly one wins. |
| 8 | Make yourself admin at sign-up | Sign-up only accepts email, password and timezone. Roles, streaks and GitHub identity in the request are ignored. |
| 9 | Guess the login | Passwords are hashed with bcrypt (12 rounds). Logins are rate-limited per IP (20 per 15 minutes) **and per account** (10 failed attempts per 15 minutes, any IP). Invite codes are rate-limited the same way. The error for a wrong email and a wrong password is identical. |
| 10 | Tell your AI to ignore its instructions | DevPet has no AI features, so there's nothing to prompt-inject. |
| 11 | Put a script in a field | React escapes all text, nothing uses `dangerouslySetInnerHTML`, and email HTML escapes pet names. helmet sets security headers on the API, and the production build ships a strict Content-Security-Policy (`script-src 'self'`, no plugins, network calls only to DevPet's API). |
| 12 | Upload something | There are no file uploads. Request bodies are capped at 10 KB (413 above that). |
| 13 | Find your `.env` in Git | `.env` files and the dev email outbox are gitignored, only `.env.example` (no real values) is in the repo, and the repo was scanned for keys and tokens. Production refuses to start without its own `JWT_SECRET` and `TOKEN_ENCRYPTION_KEY`. |
| 14 | Type a query into an input | All input is validated as plain strings and numbers before reaching MongoDB, so operators like `{"$ne": null}` are rejected (400) and `?page[$gt]=1` is ignored. |

Also: session cookies are `httpOnly` + `SameSite=Lax` (+ `Secure` in production), which blocks
cross-site request forgery. OAuth uses a `state` check, CORS is limited to `CLIENT_ORIGIN`, and
`npm audit` reports 0 known vulnerabilities in the runtime dependencies (nodemailer, zod, node-cron
and react-router were upgraded to fixed major versions).

## Tech stack

- **Client:** React 18 (Vite), React Router, Tailwind CSS, Axios, socket.io-client, html-to-image, Fontsource (self-hosted fonts)
- **Server:** Node.js, Express 5, Mongoose, zod, JWT in an httpOnly cookie, bcryptjs, helmet, express-rate-limit, node-cron, Socket.io, Nodemailer
- **Database:** MongoDB (Atlas-ready); an in-memory MongoDB for zero-setup local dev and tests
- **Tests:** Vitest + Supertest + mongodb-memory-server (server); Vitest + Testing Library + jsdom (client)
- **Quality:** ESLint (one config for client and server), `npm run lint`

## Getting started

Requirements: Node.js 20+ (developed on Node 24). MongoDB is optional for local dev.

```bash
git clone <your-repo-url> devpet
cd devpet
npm run install:all
cp server/.env.example server/.env   # Windows: copy server\.env.example server\.env
```

Run the API and the client in two terminals:

```bash
npm run dev:server   # http://localhost:5000
npm run dev:client   # http://localhost:5173
```

Open http://localhost:5173. Vite proxies `/api` to the server, so the auth cookie is same-origin in dev.

With `MONGO_URI=memory` (the default) the server boots a throwaway in-memory MongoDB. The first
run downloads a `mongod` binary (~100 MB), and **data resets every time the server restarts**.
To keep data, create a free MongoDB Atlas cluster and set `MONGO_URI` to its connection string.

### Tests and lint

```bash
npm test       # server (API, attack suite) + client (components, utils)
npm run lint
```

### Environment variables (`server/.env`)

| Variable | Purpose | Default |
| --- | --- | --- |
| `NODE_ENV` | `development` / `production` / `test` | `development` |
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string, or `memory` | `memory` |
| `JWT_SECRET` | Secret for signing session tokens. **Required in production.** | dev-only fallback |
| `JWT_EXPIRES_IN` | Session length | `7d` |
| `CLIENT_ORIGIN` | Allowed CORS origin, and where OAuth redirects back to | `http://localhost:5173` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth App credentials (optional) | empty: GitHub hidden |
| `GITHUB_CALLBACK_URL` | OAuth callback registered on the app | `${CLIENT_ORIGIN}/api/github/callback` |
| `SMTP_URL` | SMTP connection for reminder emails, e.g. `smtp://user:pass@host:587` | empty: dev saves to `server/.outbox/` |
| `MAIL_FROM` | Sender of reminder emails | `DevPet <no-reply@devpet.local>` |
| `PUBLIC_API_URL` | API URL used in email links (unsubscribe) | `${CLIENT_ORIGIN}/api` |
| `TRUST_PROXY_HOPS` | Proxies in front of the server (1 = Render, 2 = Vercel then Render) | 1 in production |
| `CLIENT_DIST` | Built client to serve; empty when the site is hosted elsewhere (Vercel) | `client/dist` in production |
| `TOKEN_ENCRYPTION_KEY` | 64 hex chars; encrypts stored GitHub tokens. **Required in production.** | derived from `JWT_SECRET` in dev |

## Deploying (free: Vercel + Render + MongoDB Atlas)

```
Browser ──► devpet.vercel.app (Vercel)        static React site, instant loads
              │  /api/*  forwarded by client/vercel.json
              ▼
           devpet-api.onrender.com (Render)   Express API, cron jobs, reminders
              ▲                │
   live feed  │ websocket      ▼
   (direct) ──┘          MongoDB Atlas
```

The browser only ever talks to the Vercel address for pages and `/api`, so login cookies stay
first-party (no cross-site cookie problems). The public live feed connects straight to the Render
server over a websocket, which Vercel can't forward. Render's free plan sleeps after ~15 minutes
idle: pages still load instantly from Vercel, but the first sign-in or quiz after a quiet spell
waits 30-60 s for the API to wake, and the hourly reminder job only runs while it's awake.

1. **Database.** Create a free **M0** cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
   Add a database user, allow network access from anywhere (`0.0.0.0/0`, since Render's IPs
   change), and copy the connection string, adding a database name:
   `mongodb+srv://USER:PASSWORD@cluster.xxxxx.mongodb.net/devpet?retryWrites=true&w=majority`.
2. **Code on GitHub.** Push this repo to a GitHub repository (private is fine).
3. **API on Render.** On [render.com](https://render.com) choose **New → Blueprint** and pick the
   repo; Render reads `render.yaml` and creates the `devpet-api` service. Fill in:

   | Variable | Value |
   | --- | --- |
   | `MONGO_URI` | the Atlas connection string from step 1 |
   | `TOKEN_ENCRYPTION_KEY` | output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `CLIENT_ORIGIN` | `https://devpet.vercel.app` for now; fix it in step 5 if Vercel gives another address |
   | `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | optional, see step 6 |
   | `SMTP_URL` / `MAIL_FROM` | optional, for reminder emails |

   `JWT_SECRET` is generated by Render. Note the service's address. If it isn't exactly
   `https://devpet-api.onrender.com` (Render adds a suffix when a name is taken), put the real
   address in **`client/vercel.json`** (the `/api/:path*` rewrite) and push.
4. **Website on Vercel.** On [vercel.com](https://vercel.com) choose **Add New → Project**, import
   the same repo and set **Root Directory** to `client` (Vercel then reads `client/vercel.json`).
   Add one environment variable, then deploy:

   | Variable | Value |
   | --- | --- |
   | `VITE_SOCKET_URL` | your Render address, e.g. `https://devpet-api.onrender.com` |

5. **Connect them.** Copy the address Vercel gives the site (e.g. `https://devpet.vercel.app`) into
   Render's `CLIENT_ORIGIN` and save (Render redeploys). Open the site, sign up, and check the
   **Live** page says LIVE.
6. **GitHub sign-in (optional).** Create a production GitHub OAuth App with homepage
   `https://devpet.vercel.app` and callback `https://devpet.vercel.app/api/github/callback`, and
   put its ID and secret into Render.
7. **Your own domain (optional, later).** Add it in Vercel under **Settings → Domains**, follow the
   DNS instructions there, then update `CLIENT_ORIGIN` on Render (and the OAuth App URLs).

Production refuses to start without `JWT_SECRET`, `TOKEN_ENCRYPTION_KEY` and a real `MONGO_URI`,
and sets secure cookies and HSTS automatically. `TRUST_PROXY_HOPS=2` (set by `render.yaml`) makes
rate limits see each visitor's real IP behind Vercel and Render.

**Single-server alternative:** the server can also serve the built site itself (one Render service,
one `onrender.com` address): use build command `npm run build:prod`, remove `CLIENT_DIST`, set
`TRUST_PROXY_HOPS=1`, and set `CLIENT_ORIGIN` to the Render address.

## Project structure

```
devpet/
├── client/                    React app (Vite)
│   └── src/
│       ├── api/               Axios instance + typed endpoint helpers
│       ├── components/        Layout, route guard, forms, stat bars
│       ├── context/           AuthContext (current user, login/logout)
│       ├── pages/             One file per route
│       ├── sprites/           Sprite-sheet config (art goes in public/sprites/)
│       └── utils/             Species metadata, small helpers
└── server/                    Express API
    ├── src/
    │   ├── config/            env loading, DB connection, petConfig (all game constants)
    │   ├── models/            Mongoose schemas (User, Pet, ...)
    │   ├── validators/        zod request schemas
    │   ├── middleware/        auth, validation, rate limits, error handler
    │   ├── services/          Business logic (pet stat decay, tokens, pet lifecycle)
    │   ├── controllers/       Thin request handlers
    │   ├── routes/            URL → middleware → controller
    │   ├── app.js             Builds the Express app (imported by tests)
    │   └── server.js          Connects to the DB and starts listening
    └── tests/                 Vitest suites
```

A request flows **route → middleware (rate limit, auth, zod validation) → controller → service → model**.
Controllers stay thin; anything worth unit-testing lives in a service.

## Architecture

```
┌──────────────┐  HTTPS + httpOnly cookie  ┌──────────────────┐        ┌───────────┐
│ React (Vite) │ ────────── /api ────────▶ │  Express API     │ ─────▶ │ MongoDB   │
│  Tailwind    │ ◀──────── JSON ────────── │  routes          │        │ (Atlas)   │
└──────────────┘                           │  → controllers   │        └───────────┘
                                           │  → services      │
                                           │  node-cron (1×/d)│ ─────▶ GitHub REST API
                                           └──────────────────┘        (feature 4)
```

<!-- Diagram placeholder: replace with an exported image in docs/architecture.png -->

### How pet stats work (decay on read)

There is no per-minute timer. Each pet stores a snapshot of `hunger`, `mood` and `health`
taken at `lastFedAt`, and the current values are computed whenever the pet is read
(`server/src/services/petStats.js`):

```
hunger = snapshotHunger - hoursSinceFed   × HUNGER_PER_HOUR
mood   = snapshotMood   - hoursSinceFed   × MOOD_PER_HOUR
health = snapshotHealth - hoursStarving   × HEALTH_PER_STARVING_HOUR
```

`hoursStarving` only counts time after hunger reached 0. With the defaults a full pet gets
hungry over 2 days and then loses all its health over 3 more. Every constant lives in
`server/src/config/petConfig.js`.

When a read finds a pet whose health has run out, the death is saved immediately (with the
exact time it died). A daily cron job (coming with streaks) will do the same for pets nobody
has looked at.

### Auth

- Passwords are hashed with bcrypt (12 rounds). `bcryptjs` is used because it needs no
  native build tools on Windows.
- Sessions are JWTs in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production), so
  page JavaScript can never read the token.
- Login returns the same error for an unknown email and a wrong password.
- Auth routes are limited to 20 requests per 15 minutes per IP; the whole API to 300.

## API (so far)

| Method | Path | Auth | Body | Notes |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | – | – | Liveness check |
| POST | `/api/auth/register` | – | `{ email, password, timezone? }` | Sets cookie, `201 { user }` |
| POST | `/api/auth/login` | – | `{ email, password, timezone? }` | Sets cookie, `200 { user }` |
| POST | `/api/auth/logout` | – | – | Clears cookie, `204` |
| GET | `/api/auth/me` | ✔ | – | `{ user }` |
| GET | `/api/pets/me` | ✔ | – | `{ pet, lastPet }` with live stats, `condition` and countdowns |
| POST | `/api/pets` | ✔ | `{ name, species, dailyGoal? }` | Adopt (and set the daily goal); `409` if you already have a living pet |
| GET | `/api/problems/today` | ✔ | – | `{ dayKey, goal, answered, theme, problem, result, leetcode }`; the next question, or the last one once the goal is met |
| POST | `/api/problems/today/answer` | ✔ | `{ problemId, answerIndex }` | Answers the current question and feeds the pet; `409` once the daily goal is met |
| GET | `/api/preferences` | ✔ | – | `{ dailyGoal }` |
| PATCH | `/api/preferences` | ✔ | `{ dailyGoal }` | 1-5 questions per day; applies to today straight away |
| POST | `/api/problems/today/leetcode` | ✔ | – | Honour-system LeetCode bonus; needs today's answer first, once per day |
| GET | `/api/github/status` | ✔ | – | `{ configured, linked, username, today }` |
| GET | `/api/github/connect` | ✔ | – | Redirects to GitHub to authorize (browser navigation) |
| GET | `/api/github/callback` | ✔ | – | OAuth return; redirects to `/pet?github=linked\|denied\|expired\|taken\|failed` |
| POST | `/api/github/sync` | ✔ | – | Feeds the pet for today's new commits (capped); `{ today, pet, user }` |
| DELETE | `/api/github/link` | ✔ | – | Disconnects GitHub, `204` |
| POST | `/api/pets/me/invite` | ✔ | – | Owner only: `{ code, expiresAt }` (reuses a still-valid code) |
| POST | `/api/pets/join` | ✔ | `{ code }` | Become a keeper of a friend's pet |
| POST | `/api/pets/me/leave` | ✔ | – | A keeper stops sharing, `204` |
| DELETE | `/api/pets/me/keepers/:userId` | ✔ | – | Owner removes a keeper |
| GET | `/api/reminders/settings` | ✔ | – | `{ enabled }` |
| PATCH | `/api/reminders/settings` | ✔ | `{ enabled }` | Turn hungry-pet emails on or off |
| GET / POST | `/api/reminders/unsubscribe?token=` | – | – | Email unsubscribe link / one-click (RFC 8058) |
| GET | `/api/graveyard?page=1` | – | – | Public: `{ page, pages, total, pets }` |
| GET | `/api/leaderboard` | – | – | Public: `{ leaders }`, top 20 longest streaks |
| GET | `/api/feed` | – | – | Public: `{ activities }`, the 30 latest live-feed events |
| WS | `/socket.io` | – | – | Public Socket.io stream; emits `activity` events |

Errors always look like `{ "error": { "message": "...", "details": [{ "field", "message" }] } }`.

## License

MIT
