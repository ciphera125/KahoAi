# Deploying Kaho AI

Everything here was built and checked on 2026-12-06. The files are real and the
images build; what has **not** been done is pointed out in "Still unproven" at
the end. Read that before you call anything live.

The domain is `kahoai.in` (owner's).

---

## 1. What runs where, and why

| Part | Address | Host | Why there |
|---|---|---|---|
| Landing site (`marketing-site/`) | `kahoai.in`, `www.` | **Cloudflare Pages** | Static files, free, fast everywhere, your preference. |
| Studio (`frontend/`) | `app.kahoai.in` | **Cloudflare Pages** | Static React app; talks to the API through a Pages Function so the cookie stays same-site. |
| Admin site (`admin/`) | `admin.kahoai.in` | **Cloudflare Pages + Cloudflare Access** | Kaho staff only. Access asks for an e-mail code *before* the page loads, which replaces the ngrok tunnel. |
| API (`backend/`) | `api.kahoai.in` | **One small server, Mumbai** (recommended) or **Render Singapore** (your preference) | See §2. |
| Phone server (`apps/voice/`) | `voice.kahoai.in` | **Same server as the API** | Plivo must reach it at a public https address. |
| Database + files | n/a | **Supabase, already `ap-south-1` (Mumbai)** | No change needed; lock its network access down (§6). |

### Why the API and the phone server share one machine
The backend listens on **two** ports: `8020` is the public API, `8021` is the
internal one the phone server uses to read each call's agent and send
transcripts back. `8021` has no cookie login: it is guarded by a shared token
and by never being public. On one machine it stays on the private Docker
network. Split across two hosts, `8021` must be opened to the internet, which
is a door that should not exist.

---

## 2. Render vs. a Mumbai server: the honest answer

You asked for Render, and **Render will work**: `render.yaml` in the repo
deploys both services as Docker web services, and I have kept it. Two things
you should know before choosing it:

1. **Render has no Indian region.** Its regions are Oregon, Ohio, Virginia,
   Frankfurt and Singapore. Singapore is the nearest to India.
2. **Every turn of a call crosses the network three times** (speech-to-text,
   the model, the voice). Pune to Singapore and back is roughly 60–90 ms;
   Pune to Mumbai is roughly 10–25 ms. On three hops, each turn, that is
   **about 150–200 ms of extra silence after every sentence the caller says**.
   Your own notes already say this (`CLAUDE.md`, "Deploy to ap-south-1").

So:

- **For the pilot (2–3 customers, demos):** Render Singapore is fine, and it is
  far less work. Use `render.yaml`.
- **For public launch:** move the two services to one small Mumbai machine
  (AWS Lightsail or EC2 `ap-south-1`, or DigitalOcean Bangalore).
  `docker-compose.yml` + `deploy/Caddyfile` do that, with automatic https.

My recommendation: **start on Render to get live this week, with the Mumbai
move planned before you take paying traffic.** The Docker images are the same
in both, so the move is a copy of the env file and a DNS change, not a rewrite.

One more Render-specific caution: Render's free and starter plans **sleep or
share CPU**. A sleeping phone server means a ringing phone and nobody there.
`render.yaml` therefore puts the voice service on `standard`.

---

## 3. Order of work

Do these in order. Nothing later works if something earlier is skipped.

### Step 0: Secrets, once (30 minutes, you, not Claude)
```bash
openssl rand -hex 32   # SECRETS_KEY       (encrypts stored provider credentials)
openssl rand -hex 32   # INTERNAL_API_TOKEN (backend <-> phone server)
openssl rand -hex 32   # WEBHOOK_SECRET     (Plivo webhooks)
openssl rand -hex 24   # ADMIN_SIGNUP_CODE  (needed to create an admin account)
```
- **Write `SECRETS_KEY` down somewhere outside this machine.** Lose it and
  every stored Plivo credential becomes unreadable. A password manager is fine.
- **Rotate the keys that were pasted into chat earlier**: the Supabase
  `sb_secret_...`, and the Deepgram / Smallest / ElevenLabs / Cartesia / Google
  keys (`HANDOFF.md` has been listing these for weeks). Delete the Google key.
- Keep the old values until the new ones are in place, then restart.

### Step 1: Supabase hardening (20 minutes)
1. Project Settings → Database → **Network restrictions**: allow only the
   server's address (Render gives static outbound IPs; a Mumbai VM has one IP).
   Right now it is open to every address on the internet.
2. Confirm **backups** are on (Supabase Pro). A free project's backups are
   limited; call data is not something to lose.
3. Keep `DATABASE_SSL=verify` and the CA file. Download the CA from
   Project Settings → Database → SSL and either paste the PEM into
   `DATABASE_SSL_CA` or mount the file.
4. `DATABASE_URL` must be the **session pooler** on port 5432. The code refuses
   port 6543 outright (migrations and live transcripts need a real session).
5. Run `scripts/harden_recordings_bucket.py` if it has never been run.

### Step 2: DNS at Cloudflare (15 minutes)
| Name | Type | Value | Proxy |
|---|---|---|---|
| `kahoai.in` | Pages | the landing Pages project | Proxied |
| `www` | CNAME | `kahoai.in` | Proxied |
| `app` | Pages | the Studio Pages project | Proxied |
| `admin` | Pages | the admin Pages project | Proxied |
| `api` | A | the server's IP | Proxied is fine |
| `voice` | A | the server's IP | **DNS only (grey cloud)** |

`voice` must be **DNS only**. Call audio is a websocket carrying 8 kHz
mu-law both ways for the whole call; sending it through Cloudflare's proxy adds
a hop to every packet and risks idle-timeout disconnections mid-call.

(On Render, `api` and `voice` are CNAMEs to the Render service addresses
instead; `voice` still grey-cloud.)

### Step 3: The three websites on Cloudflare Pages (45 minutes)
Three separate Pages projects, all from this repo:

| Project | Root directory | Build command | Output |
|---|---|---|---|
| `kaho-site` | `marketing-site` | `npm ci && npm run build` | `dist` |
| `kaho-studio` | `frontend` | `npm ci && npm run build` | `dist` |
| `kaho-admin` | *(repo root)* | `cd admin && npm ci && npm run build` | `admin/dist` |

The admin project builds from the repo root because `admin/src` imports
`../frontend/src` (it reuses the Studio's components on purpose).

For `kaho-studio` and `kaho-admin`, set one environment variable:
`API_ORIGIN = https://api.kahoai.in`. It is read by
`functions/api/[[path]].js`, which passes `/api/...` to the API from the site's
own address. That is what keeps the sign-in cookie same-site, keeps CORS out of
the picture, and lets the page's security policy stay `connect-src 'self'`.
**The address comes from that setting only, never from the request**, so the
function cannot be turned into an open relay.

Then: **Cloudflare Access on `admin.kahoai.in`**: Zero Trust → Access →
Applications → Self-hosted → allow only your two admin e-mail addresses. This
is a second lock in front of the admin site's own password login.

### Step 4: The two servers
**On Render** (your preference):
1. New → Blueprint → point at this repo. It reads `render.yaml`.
2. Fill in every variable marked `sync: false` in the dashboard. They are
   deliberately not in git.
3. Set `STUDIO_INTERNAL_URL` to the backend's **internal** Render address
   (Render private networking), not a public one.
4. Deploy backend first (it runs the migrations at start), then voice.

**On one Mumbai server** (recommended for launch):
```bash
# on the server, with Docker installed
git clone <repo> kaho && cd kaho
cp deploy/env.backend.example deploy/.env.backend   # fill in
cp deploy/env.voice.example   deploy/.env.voice     # fill in
cp deploy/env.example         deploy/.env           # DOMAIN=kahoai.in, ACME_EMAIL=you@...
docker compose --env-file deploy/.env up -d --build
docker compose ps        # all three healthy
```
Caddy gets the https certificates for `api.` and `voice.` by itself. The
firewall needs only 22, 80 and 443 open.

### Step 5: Plivo (15 minutes)
In the Plivo console, on your number's application:
- Answer URL: `https://voice.kahoai.in/answer?secret=<WEBHOOK_SECRET>` (POST)
- Hangup URL: `https://voice.kahoai.in/hangup?secret=<WEBHOOK_SECRET>` (POST)
- Leave signature validation on. The server checks **both** the secret and
  Plivo's V3 signature, and rebuilds the signed URL from `PUBLIC_HOST`, so
  `PUBLIC_HOST` must be exactly `voice.kahoai.in`.

### Step 6: First accounts
1. Open `https://admin.kahoai.in` (through Cloudflare Access), sign up with an
   address in `ADMIN_EMAILS` **and** the `ADMIN_SIGNUP_CODE`. Nothing else can
   ever create an admin account.
2. Open `https://app.kahoai.in`, create the organization; whoever creates it is
   its admin.
3. In the admin site, give that organization a plan and confirm it. **Without
   an active plan the Studio shows only the rate card**, and every other API route
   answers 402. This is by design and it will look like a broken deploy if you
   forget.
4. **Google sign-in ("Continue with Google").** Set `GOOGLE_CLIENT_ID` and
   `GOOGLE_CLIENT_SECRET` on the API server (Google Cloud project `kaho-ai-517319`,
   client "Kaho Studio Web"), and `STUDIO_URL=https://app.kahoai.in`. Then, in Google
   Cloud, Google Auth Platform, Clients, "Kaho Studio Web", add exactly:
   - Authorised JavaScript origin: `https://app.kahoai.in`
   - Authorised redirect URI: `https://app.kahoai.in/api/auth/google/callback`

   Without those two lines Google refuses with `redirect_uri_mismatch`. The app is
   already "In production" (anyone with a Google account) and `kahoai.in` is an
   authorised domain. Changes at Google can take minutes to a few hours.

---

## 4. The test before you trust it

Run these against the deployed system, in this order, and write down what
happened:

1. `curl https://api.kahoai.in/healthz` → `{"ok":true}`
2. `curl https://voice.kahoai.in/healthz` → `{"ok":true}`
3. `curl https://voice.kahoai.in/answer` → refused (no secret, no signature).
4. Sign in to the Studio from a phone on mobile data. Cookie must survive a
   page reload (that is the same-site check).
5. **One real inbound call.** Listen for: the recording notice within half a
   second, the greeting by ~2 s, no silence mid-call.
6. **Two real calls at the same time.** This has never been tested. Use two
   phones. Watch both transcripts in the Studio.
7. **One full Hindi call.** Also never tested end to end.
8. A call that you let run to the duration limit, to see it hang up cleanly.
9. Check the Studio shows the call, the transcript is masked, and the recording
   plays.

---

## 5. Security: what is already enforced

Built and tested in the code, not aspirations:

- **Webhooks**: `/answer`, `/hangup`, `/transfer` need `WEBHOOK_SECRET` *and*
  Plivo's V3 signature; a signed nonce is accepted once (replay guard).
- **The audio stream**: `/ws` needs a single-use token that `/answer` issues,
  valid for `STREAM_TOKEN_SECS`. The call's settings stay on the server, so a
  forged stream URL cannot change the agent, the prompt or the language.
- **Caddy publishes only five paths** on `voice.kahoai.in`
  (`/answer`, `/hangup`, `/transfer`, `/ws`, `/healthz`). Anything else is a
  404 at the proxy, so no future route becomes public by accident.
- **The API answers only its own host and its own pages' origin** (DNS-rebinding
  and cross-site protection), and in production only over https.
- **Two separate doors**: the admin site has its own accounts, its own cookie
  (`kaho_admin`, path `/api/admin`), its own origin and its own rate limits.
  Only `ADMIN_EMAILS` may hold an account, re-checked on every request.
- **Containers**: both run as a non-root user, with all Linux capabilities
  dropped and `no-new-privileges`; the backend's filesystem is read-only.
  Only Caddy publishes a port.
- **No secret is in git or in an image.** `.dockerignore` keeps `.env`,
  `data/`, `recordings/`, `leads/` and `logs/` out of every build, and a test
  (`apps/voice/tests/test_deploy_files.py`) fails if a secret-looking name is
  ever baked into a Dockerfile or a real-looking value appears in an example.
- **Stored call content is masked** (`masking.py`); recordings are the one
  deliberate exception and are deleted after `RECORDING_RETENTION_DAYS`.
- **Logs mask `token=`, `stream=` and `secret=`.**

## 6. Security: what is NOT handled, and what you must decide

- **Supabase network access is open to all addresses.** Close it (§1).
- **Supabase-stored recordings are never deleted.** The retention sweep deletes
  only the local copy. A recording uploaded today stays in Supabase forever.
  This is a privacy promise you are currently not keeping. Ask me to build it.
- **No alerting.** If the phone server dies at 3 a.m., nothing tells you; calls
  just fail. Render's health check restarts it; the Mumbai setup restarts it;
  neither sends you a message. Simplest fix: an uptime checker (Better Stack,
  free) on both `/healthz` addresses.
- **No payment gateway.** Top-ups and plans are confirmed by hand in the admin
  site. That is fine for a pilot and will not scale past a handful of customers.
- **Google login does not exist.** Sign-in is e-mail and password. Fine for an
  invite-only pilot; build it before public sign-up.
- **No log shipping and no backup of the voice server's volumes.** `data/`,
  `logs/calls/`, `leads/` and `recordings/` live in Docker volumes on one
  machine. Transcripts and leads are mirrored to Supabase; the local
  originals are not backed up.
- **One machine, one point of failure** (in both the Render and the Mumbai
  setup, the phone server is a single process). Accept it for the pilot.
- **DPDP / Aadhaar Data Vault** is with your CA, unresolved. Recordings hold
  unmasked ID numbers if a caller reads one out.
- **The landing page's recording FAQ still says `TODO(legal)`.**
- **Calendly is not connected** (needs your token); nothing has ever been
  booked.

---

## 7. Still unproven (checked honestly)

- The Docker images **build** and the backend image starts; **neither has
  handled a real call.**
- `docker-compose.yml` has never been run end to end on a real server, and
  Caddy has never been asked for a real certificate for `kahoai.in`.
- The Cloudflare Pages Function has not run on Cloudflare; it was reviewed, not
  executed. The same-site cookie behaviour across `app.kahoai.in` →
  `api.kahoai.in` is reasoned about, **not measured**.
- `render.yaml` has not been applied to a Render account.
- Two simultaneous real calls, a full Hindi call, and a real call on the
  current phone-server code: all still untested, as before.
