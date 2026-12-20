# Kaho AI: session handoff

**Purpose.** This file is the memory between sessions. A new session starts with
no context, so it reads this first. Nothing here is a substitute for the code:
verify a specific claim against the repo before relying on it, especially the
"unverified" items.

**How to use it**
- End of a session: tell Claude *"update HANDOFF.md"*. It rewrites the state
  sections (1, 3, 4, 5, 6) to match reality and appends to the session log (9).
- Start of a session: tell Claude *"review HANDOFF.md"*. It reads this, checks
  `git log` and `git status` against section 2, and reports what is done, what is
  open, and what it would do next, before touching anything.

Last updated: 2026-12-20, 22:50 IST. **Read first: what is live and what is open.**

- **Live:** `origin/main`, `origin/dev` and the server are on `a67b49b`; CI run 132 passed, and `backend` and `voice` were healthy after the deploy.
- **Live since today:** the phone-slot release, the proxy refresh in `deploy/autodeploy.sh`, motion Part 1 wiring and Part 2 (Studio and admin),
  confirm-before-delete for tools and documents a published agent uses, carousel arrows, and two Storage changes (unchanged record files are not
  uploaded again; folders and files are named for the organization and the person, migration 039).
- **Not done, needs the owner's yes:** moving files already in Storage to the new names. In the backend container: `node src/renameStoredFiles.js`
  (lists only), then `--apply`. This session did not run it or check whether anyone else has.
- **Not checked:** the new Storage names on a real call or in the real bucket; the motion work on a real phone, trackpad, screen reader, Safari or
  Firefox.
- Open security and server items are kept privately in `~/.kaho/`, not in this public repo.

Previous header follows.

Last updated: 2026-12-16. **Newest, read first: no product code changed. Two reports and one honest readiness answer; two decisions are waiting on the owner.**

- **Reports are private, on the owner's Mac only, not in this public repo:** `~/.kaho/cost-report/` (cost per call minute, with a per-call CSV) and
  `~/.kaho/tool-accuracy/report.md` (how tools work, real examples, causes, proposed fixes, 20-scenario test plan).
- **Waiting on the owner:** (1) which one use case the 20 test scenarios cover; (2) approval for a small Groq spend to run them on gpt-oss-20b and 120b.
  No tool-call fix is to be applied before the owner approves it.
- **To tighten the cost report, the owner exports:** speech, voice and model usage from each provider's console, and the domain invoice.
- **Not read:** live-server call logs and live agents' tool lists.

Previous header follows.

Last updated: 2026-12-15. **Newest, read first: no code changed this session; it was a research answer on AssemblyAI TTS. `dev` is clean and level with `origin/dev` (`c0fbf18` plus this handoff). `main` is NOT touched and is behind `dev`.**

- **Decision (owner asked, research only):** stay on Plivo Koyal; do not switch to AssemblyAI TTS-1.1. Koyal is $0.0065 (INR 0.65) per 1,000 characters, AssemblyAI $0.015 (about 2.3x); Koyal first audio measured 72-93ms on our real call, AssemblyAI's ~90ms is its own claim and it hosts in US/EU only (no India region found), so expect extra delay from Mumbai.
- **Unknown, would need a listening test:** AssemblyAI Hindi was added in TTS-1.1 on 2026-12-09; nothing found on Hinglish mixing. It has no pronunciation dictionary or speed control yet and watermarks all audio. It would also put speech-to-text and voice on one supplier.
- **If revisited:** play five real lines (Hinglish, a rupee amount, a phone number, "KahoAI") in AssemblyAI's playground against Meera; only if clearly better, measure delay from Mumbai, then write an adapter like `koyal_tts.py`. Nothing was written or measured here.

Previous header follows.

Last updated: 2026-12-14. **Newest, read first: `main` is at `25e9c20`, CI passed (all four jobs) and both websites serve it.**

- **Not confirmed:** that the server pulled `25e9c20` (its 5-minute timer; not visible from outside). Check: admin site, "What people do" loads.
- **Live addresses:** `app.kahoai.in` (Studio) and `admin.kahoai.in`. `kaho.app.kahoai.in` does not resolve.
- **New since the last header:** admin "What people do" (people, every action, every error); sign-ups and sign-ins recorded; a plan choice is now a
  request only an admin's Approve starts; phone numbers need Plivo to confirm ownership (`VERIFY_NUMBER_OWNERSHIP`, on by default, **never run against
  the real Plivo**); an admin types new passwords for Studio and admin accounts; admin sees numbers in full; admin passwords are 8+ (was 12);
  migrations 037 and 038.
- **Mac only:** `backend/.env` has `ADMIN_EMAILS` with all three admin addresses and `RECORDINGS_LOCAL_DIR`. The live server's admin list is its own.
- The working notes (`CLAUDE.md`, `CLEANROOM.md`, `PROGRESS.md`, `docs/`) are no longer tracked: they live on the owner's Mac only. They remain
  readable in older commits of the public repo.

Previous header follows.

Last updated: 2026-12-13 (night). **Newest, read first: what the caller hears is now the agent's own, and it is live.**

- **Published** as `94e0e65`, pushed to `dev` and then straight to `main` (`git push origin dev:main`) on the owner's say-so. CI and the server's own
  5-minute timer do the rest; the run was not watched (`gh` prints nothing in this sandbox, so read Actions in a browser).
- **Live with it, and the owner chose both:** masking is OFF (Aadhaar and PAN stored in full unless `MASKING=on` is set on the server), and migration
  036 drops the one-organization-per-number rule, with the first add of a number still unchecked against Plivo ownership (a HIGH finding, reported
  2026-12-13, not fixed).
- **New in Call settings, per agent, published like everything else:** a **voice** (three Plivo Koyal voices, Hindi and English: `meera`, `ritika`,
  women, and `aman`, a man) with an instant **Preview** played from `frontend/public/voices/*.wav`, fetched when the Studio loads; and a **background
  sound** (`none`, `home`, `call_center`), generated in code, no audio file shipped and nothing to resample.
- **Speech to text is switchable now:** `STT_PROVIDER` takes `deepgram` (still the default), `assemblyai` (live, Hindi and English, the one the owner
  liked) or `groq` (Whisper, not live). The Mac is on AssemblyAI.
- **Nothing here has been heard on a real call**: not a voice, not a background sound, not the faster hang-up, not backchanneling.
- The previous header's publishing instructions still hold, except that `git push origin dev:main` was used instead of a merge.

Previous header follows.

Last updated: 2026-12-13. **Work on `dev`; merging `dev` into `main` publishes everything.** This replaces the "Redeploy today" and
"a git push does not update them" lines below.

- **Publish:** `git checkout main && git merge dev && git push origin main && git checkout dev`. Allow 10-15 minutes. Pushing `dev` changes nothing live.
- **CI** (`.github/workflows/ci.yml`): jobs `test` (phone server), `backend`, `web`; on `main` then `sites` uploads Studio and admin to Cloudflare Pages
  (GitHub secrets `CLOUDFLARE_API_TOKEN`, Pages Edit only, about one year from 2026-12-12, and `CLOUDFLARE_ACCOUNT_ID`). `sites` is green even with no
  token: it only warns.
- **Server:** `deploy/autodeploy.sh`, run every 5 minutes by the `kaho-autodeploy` systemd timer: deploys the newest `main` only if the three test jobs
  passed, waits while a call is live (`/busy`, not published by the proxy), never touches the server's env files. Log:
  `journalctl -u kaho-autodeploy.service`. It reads the public repo anonymously: **if the repo goes private it needs a read-only deploy key.** No
  rollback: revert on `main`. A commit whose containers come up unhealthy is still marked deployed, so check after publishing.
- **Proven 2026-12-12:** the server updated itself to `ca72a54`, and a re-run uploaded both sites.
- **Local `dev` uses its own empty database** (`kaho_dev`, local Postgres) with Supabase storage blank. Live settings are backed up in `.env.live` and
  `backend/.env.live` (ignored by git). Database migrations reach the live database only when the server deploys.
- **SSH** works only from the owner's usual address; a VPN or private relay makes it time out.
- **Open:** real phone call on the server (inbound and outbound), sign-in on the live sites; repo is still public and anyone who can push to `main`
  runs code on the server (reasoned, not attacked); the rest of the list below.

Previous header follows.

Last updated: 2026-12-12 (evening). **Newest, read first: the product is DEPLOYED and live.** It replaces the "server not created" lines below.

- **Live:** `app.kahoai.in` (Studio) and `admin.kahoai.in` on Cloudflare Pages (`kaho-studio`, `kaho-admin`, direct upload: **a git push does not update
  them**); `api.kahoai.in` and `voice.kahoai.in` on one AWS server in Mumbai (Docker Compose: backend, voice, Caddy). Database: the same Supabase as local.
- **Plivo now points at `voice.kahoai.in`** (answer and hang-up, `?token=`). The Mac is no longer needed for calls.
- **Not yet proven:** no real phone call on the server, no real sign-in on the live sites, Google sign-in not tried there.
- **Server details, cost, security findings:** in `~/.kaho/deployment-notes.md` on the owner's Mac, **not here, because this repository is public**.
- **Open:** real inbound + outbound test call, then watch memory; Cloudflare Access on `admin`; disk/memory alert script, `deploy.sh`, `REDEPLOY.md`,
  encrypted env backup, 24-hour cost check; raise the AWS budget alert to $16 (owner); `docs/DEPLOYMENT.md` says `?secret=` where the code needs `?token=`;
  the CLAUDE.md dashboard link still says ngrok. Redeploy today = copy the code over SSH and `docker compose up -d --build`; for a website, build and
  `wrangler pages deploy dist --project-name kaho-studio|kaho-admin --branch main`.

Previous header follows.

Last updated: 2026-12-12 (night). **Newest, read first: recordings, Live calls, Google linking, the profile popup, the plan popup, Knowledge editing, the
system check and the first-sign-up tour are all built and pushed (`c96309f`).** Session log entry "2026-12-12" has the detail. Short version:

- **Recordings did not play** because `backend/.env` still said `SUPABASE_RECORDINGS_BUCKET=call-recordings` (old bucket, Supabase answers 400); it is
  `kaho-customer-records` now, as in the examples. **A backend restart is needed after any `.env` change.** Today's call `e1a4052f` had no recording
  because the call hung after `end_call`: the teardown now saves the recording and writes the call's closing line itself
  (`server.teardown_steps`, tests in `apps/voice/tests/test_call_teardown.py`). **Why the call stalls after a graceful end is NOT found** (also seen on
  `c8f8d8ab`, 2026-11-22); both calls used the newer "goodbye_spoken" path. A fresh real call is the check.
- **Live page** no longer lists a call the carrier reported as over (`duration_secs` > 0). Two old calls were stuck "answered" with no `ended_at`.
- **Google sign-in now LINKS an existing password account** with the same verified e-mail (reverses 2026-12-11); other sessions are signed out. Residual
  risk: password sign-up does not verify e-mail (pre-registration). In `CLEANROOM.md`.
- **Plan popup:** the rate card opens once on a first sign-in with no plan, and when a change is refused with `subscription_required`
  (`frontend/src/planPrompt.js`, `components/PlanPrompt.jsx`). No payment gateway yet: **Razorpay is the recommended one, not started** (needs the
  owner's account and test keys). Activate only from the signed server-to-server confirmation, idempotently; pen-test it.
- **Profile popup** (photo, name, email, password, sign out; `PATCH /api/me/profile` takes `name`), **Knowledge** (Edit/Save, "Import a text file", passages cut
  at sentence ends; still keyword search, top 3), **system check** (opens the newest recording; plain customer wording), **Overview** (setup steps drawn once),
  **tour** starts by itself for accounts under 24 hours old and the plan popup waits for it, **bell** icon larger / count smaller.
- **Running locally:** backend :8020 and phone server :8765 were restarted by this session (logs `/tmp/kaho-local-api.log`, `/tmp/kaho-local-voice.log`);
  **ngrok was started by this session** for `open-buckskin-wolverine.ngrok-free.dev` -> :8765 and dies with the Mac or if another machine takes the
  address (ERR_NGROK_334 was the earlier blocker; the Studio's "voice server answered 404" means the tunnel is down or elsewhere).
- **Open:** GitHub CI not checked (`gh` missing); no real call since the teardown fix; Google sign-in never tried end to end; "Change password" fails for
  Google-created accounts; e-mail verification at sign-up; no gateway; the AWS server still not created (owner owes: budget-alert address and "go");
  Activate answer due about Dec 16-22; keys pasted in chat still to rotate (this session also printed the Supabase secret key to the terminal once);
  `CLAUDE.md` still says "No plan, no Studio" and omits Google sign-in; the frontend theme test fails only because the folder name has a space.
  Tests: backend 1124 (34 skipped), voice 1092, Studio 142 (+1 that failure).

Previous header (2026-12-11) follows.

Last updated: 2026-12-11. **Newest, read first: Google sign-in is built and pushed (`4c5b723`), Aayushi's "look around without a plan"
is merged (`480566a`), and the backend host is now AWS Mumbai, waiting on two answers from the owner.** Session log entry "2026-12-11" has the detail.

**Git.** `main` == `origin/main` at `4c5b723`, working tree clean before this handoff edit. `origin/website-redesign` (Aayushi) is behind `main`;
she should pull `main` before her next change. GitHub CI was NOT checked for this push (`gh` is not installed).

**Backend host: AWS, Mumbai (`ap-south-1`). Nothing is created yet.** Account `kahoai` (804253135234), signed in in the owner's Chrome. Billing,
Credits shows **$100.00 "AWS Free Tier" credit, active, $0 used, expires 2027-12-10**. The account is on AWS's **Free plan: it closes about 6 months
after sign-up (around 2027-06-10) or when the credit is used up, unless upgraded to a paid plan** (upgrading keeps unused credit). **AWS Activate**
($1,000 tier) was applied for on 2026-12-10; answer expected around Dec 16-22 by e-mail to `aditya@kahoai.in`. The AWS MCP tool here has NO
credentials; work through the console in Chrome (or CloudShell inside it). Agreed shape, priced from AWS's own price list (published 2026-12-10):
one **t4g.small** (ARM, 2 vCPU, 2 GB, $0.0112/h = $8.18/month) + public IPv4 (~$3.65) + 20 GB gp3 (~$2) = **~$14/month, so ~7 months on $100**.
ARM on purpose: this Mac is ARM, so the Docker images already built and tested here run unchanged. t4g.medium (4 GB) is ~$22/month if needed.
**Waiting on the owner:** (1) which address gets a $5/month budget alert (`aditya@kahoai.in` or `adityanair5002@gmail.com`), (2) "go" to create the
budget and the server. Then: import `~/.ssh/kaho_oracle.pub`, Ubuntu 24.04 ARM, security group 22 (owner's IP only)/80/443, Elastic IP, Docker,
code copied without GitHub access, `deploy/.env*` from the local settings (same `SECRETS_KEY`, or stored Plivo credentials become unreadable),
`docker compose up`, Cloudflare DNS `api` (proxied ok) and `voice` (DNS only), attack pass. **Ask before** switching the Plivo number to
`voice.kahoai.in` and before locking Supabase's network access to the server's IP.

**Oracle Cloud: blocked, do not keep retrying.** Sign-up got to the card step (tenancy name `adityanair5002`, home region India West (Mumbai),
e-mail verified), but the CyberSource card frame crashed in Chrome twice and Oracle then answered "Number of requests reached. Contact Oracle
support." Repeated card attempts risk a permanent refusal. If wanted later: one try after 24h in Safari, or Oracle's support chat.
**Azure for Students** (checked on Microsoft's offer page): $100 for 12 months, no card, college e-mail, **one subscription per student, not
transferable**; told the owner not to use someone else's college e-mail (Microsoft can switch it off, taking the phone line with it). Central India
prices: B1ms 2 GB ~$16/month, B2pls_v2 4 GB ~$23. **Running on this Mac with a Cloudflare Tunnel** was offered as the ₹0 fallback (not set up).

**SSH key for the server:** `~/.ssh/kaho_oracle` (ed25519, no passphrase, comment `kaho-oracle-server`), private half on this Mac only. The name
says Oracle but it is meant for whichever server we use.

**Google sign-in ("Continue with Google"), built test-first and pushed.** Google Cloud project **`kaho-ai-517319`** ("Kaho ai"), in Google
account `adityanair5002@gmail.com`; consent screen "Kaho AI", **External, In production** (anyone with a Google account; scopes openid, email,
profile only, so no Google review; no logo on purpose, a logo would force review); home/privacy/terms `https://kahoai.in`, `/privacy`, `/terms`;
authorised domain `kahoai.in`. Web client **"Kaho Studio Web"**: origin `http://localhost:5173`, redirect
`http://localhost:5173/api/auth/google/callback`. **Add the `https://app.kahoai.in` origin and `.../api/auth/google/callback` when the Studio
deploys** (`docs/DEPLOYMENT.md` step 6). `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are in `backend/.env` (gitignored; the owner pasted the
secret there; it was never in chat). Code: `backend/src/services/googleAuth.js`, `User.googleAccount`, `authController.googleStart/googleCallback`,
migration **034 (`users.google_sub`), applied to the live Supabase database**, `frontend/src/googleSignIn.js`, buttons on `SignIn.jsx`. Rules:
new person gets their own organization (named from the form, else "<Name>'s team") or the invite's at its role; returning one matched by Google
`sub`; an existing password account with the same e-mail is refused, **never merged**; only verified e-mails; no Google token stored. **Never
tried end to end with a real Google account** (Google's account chooser was reached; the owner has to sign in). Tests then: backend 1105 (34
skipped), Studio 102, deploy files 11.

**Running locally at the end of the session:** backend :8020 (restarted with Google settings), phone server :8765, Studio dev :5173, admin :5174
(`vite preview` of a fresh build), marketing dev :4000. **ngrok failed with ERR_NGROK_334: `open-buckskin-wolverine.ngrok-free.dev` is held by
another machine** serving an older admin build, so Plivo calls through that address reach that machine, not this one. Do not test calls until
that is sorted.

**Docs still stale:** `CLAUDE.md` still says "No plan, no Studio" (now: every page can be read, every change refused with 402, calls blocked) and
does not mention Google sign-in.

Previous header (2026-12-07) follows.

Last updated: 2026-12-07. **kahoai.in is LIVE, and the deployment files are committed and pushed (`ff98f26`).**

**Live now, verified by fetching it, not by trusting a dashboard:** `https://kahoai.in` and `https://www.kahoai.in` serve the landing site
(`marketing-site/`) from Cloudflare Pages, free, with Cloudflare's SSL and an http -> https redirect. Home, features, book-a-call, privacy and terms
all answer 200; an unknown path answers 404; the site's own security headers are served. The Pages project is **`kaho-site`**, created by **Direct
Upload** (the built `dist/`), NOT connected to git: **a push to GitHub does NOT update the website**, someone must re-upload or the project must be
recreated as git-connected.

**Domain.** `kahoai.in` is on Cloudflare (Free plan) in the account `Theciphera125@gmail.com`, account id `f6569979c94ec6e3cf4dc5873ee2024a`.
Registrar is still **GoDaddy**; nameservers were moved to `katja.ns.cloudflare.com` / `rodrigo.ns.cloudflare.com` on 2026-12-06 evening and the `.in`
registry published the change overnight (active 2026-12-07 01:34). **E-mail was preserved and is working**: MX (secureserver), SPF, DMARC,
autodiscover SRV and both GoDaddy DKIM records (`secureserver1/2._domainkey`, added by hand because Cloudflare's scan missed them) all resolve. The
apex's two old GoDaddy parking A records were replaced by `CNAME kahoai.in -> kaho-site.pages.dev`.

**Still to deploy, all blocked on ONE decision: where the backend server lives.** `app.` (Studio), `admin.` (admin site) and `voice.` (phone server)
have no DNS records and no Pages projects yet. The Studio and admin site are useless until the API exists anyway (no plan, no login, no data).
Hosting facts checked on 2026-12-06/07, not from memory: **Render has no Indian region** (Oregon, Ohio, Virginia, Frankfurt, Singapore);
**Fly.io has dropped India** (17 regions, nearest Singapore); **Railway has no India** (California, Virginia, Amsterdam, Singapore). Singapore instead
of Mumbai costs roughly 150-200ms of extra silence per turn, because every turn crosses the network three times. Real options: **DigitalOcean
Bangalore ~$12/month** (2 GB; their own page confirms the datacenter and price; `docker-compose.yml` runs on it unchanged) or **Oracle Cloud Always
Free in Mumbai/Hyderabad** (free forever, ~2 Arm cores and 12 GB, but arm64 so the images need rebuilding, and free Indian capacity is often
unavailable). DigitalOcean is **not** free: its signup credit is disputed ($200/60 days vs $5/90 days per DigitalOcean's own forum) and the GitHub
Student Pack credit ended 2026-07-31. `render.yaml` is kept and works, as the owner's original preference.

**A blocker for the Studio and admin sites: the Cloudflare GitHub App is installed on the WRONG GitHub account.** Chrome is signed in as
`Adinair01`, but the repository is `ciphera125/KahoAi` (checked against GitHub's API: a separate user account). Cloudflare lists repositories by
installation, so it cannot see the repo; adding `Adinair01` as a collaborator would NOT fix it. Someone must sign in to Chrome as `ciphera125` and
install the app there (or those two sites get Direct Upload too). The stray `Adinair01` installation can be removed at GitHub, Settings,
Applications.

**Known Cloudflare quirk, do not be alarmed by it:** attaching the custom domain showed "An unknown error occurred... Record does not exist" while
the change had in fact already applied. Check live DNS before believing that error. Immediately after attaching, `kahoai.in` answered **522** for a
minute because the DNS record existed before the Pages project had registered the domain; it cleared itself once the custom domain went Active.

**What the deployment files are and what was proved**, built test-first on 2026-12-06 (the red run was shown first: 9 of 9 failed with no files):
`backend/Dockerfile`, `apps/voice/Dockerfile`, `.dockerignore` (+ `backend/.dockerignore`), `docker-compose.yml`, `deploy/Caddyfile`,
`deploy/env.*.example`, `render.yaml`, a Cloudflare Pages Function for the Studio and the admin site (`*/functions/api/[[path]].js`) with
`wrangler.toml` for each, a `/healthz` on the phone server, and `docs/DEPLOYMENT.md` (**read this before deploying anything**: what goes where, the
order of work, the test list, and section 6, what deployment does NOT solve). Tests: `apps/voice/tests/test_deploy_files.py` (11),
`frontend/src/apiProxy.test.js` (9), `admin/src/apiProxy.test.js` (1, so the two copies of the proxy cannot drift). Proved by running: both images
build and run non-root with no secret inside; the backend image applied all 33 migrations against a real Postgres and came up healthy in production
mode; the four-service stack came up cold in one command; only Caddy publishes a port; Caddy's path allow-list was tested with a copy of the real
config. **Never proved:** no real call has been made on a container, the compose stack has never run on a real server, Caddy has never been issued a
real certificate, and `render.yaml` has never been applied to a Render account. Tests at the push: voice 1088, backend 1081 (34 skipped), Studio 95,
admin 9, marketing 69; ruff and eslint clean; all sites build.

Earlier header follows (still true for everything before the deployment work).

Last updated: 2026-11-25 (deployment planning, discussion only, no code changed since `0437bef`). **Newest, read first:** the owner owns `kahoai.in` and
asked to make the system deploy-ready. Nothing was built yet; the plan and open decisions are in the last session-log entry ("2026-11-25: deployment
plan"). Short version: voice server and backend on ONE small server in Mumbai (AWS or DigitalOcean, owner to choose), the three websites on Cloudflare
Pages, database stays on Supabase (already `ap-south-1`), Google login before public launch, and the "Book a Demo Call" button still to be discussed.
Earlier header, still true: 2026-11-22 (end of the third session of the day). **Current state:** Calendly booking, the Publish button, a
security pass and the removal of two Settings sections are built and pushed (see the newest session-log entries). Tests: backend 1081 (34 skipped
as before), voice 1077, frontend 86, admin 8; ruff and eslint clean; all web apps build. **How things run now:** backend :8020 (production mode,
`NODE_ENV=production` in `backend/.env`), phone server :8765 on 127.0.0.1 only, Studio dev server :5173 (this machine only), marketing :4000, and
the admin site on :5174 is `vite preview` of the BUILT files (run `cd admin && npm run build && npm run preview`), which is what the ngrok tunnel
`open-buckskin-wolverine.ngrok-free.dev` points at. **Never point the tunnel at a dev server.** Calendly is NOT connected yet (it needs a token from the
owner); nothing real has ever been booked. Migration 033 (`meeting_bookings`) is applied to the live database.
Earlier state (before today's later sessions): `main` was at `ec2a269` on GitHub plus a handoff commit, and `website-redesign` was fast-forwarded to `ec2a269` (it had no work of its own, only a
stale copy). Tests then: backend 999, voice 962, frontend 74, marketing-site 69; ruff and eslint clean; both sites build.
Migration 032 (`call_events.outcome`) is applied to the live database. Running locally: backend :8020/:8021, Studio
:5173, admin :5174 (also serves the phone server's /answer /hangup /transfer /ws through its Vite proxy), marketing
:4000, phone server :8765, one ngrok tunnel `open-buckskin-wolverine.ngrok-free.dev` -> :5174. **The agent
`ag_ec797f807341` has unpublished changes** (task tools, questions, silence follow-up): live calls use version 2 until
someone tests and publishes. Newest work is in the last three session-log entries (2026-11-22). Older header follows.

Last updated (older): 2026-11-12. **State then:** `main` is 3 commits ahead of the 2026-11-08 work and pushed
through `6d38dc7`; the redaction-gap fix (`redact.js`, `archive.js`, `verify_storage.mjs`, `redact.test.js`, docs) is
**uncommitted** until the owner says "commit and push". Backend 626 tests pass, lint clean. The newest entries of the session
log (bottom) cover 2026-11-09 to 2026-11-11: Kaho Builder accuracy and history, tool log, Supabase Storage in numbered folders,
no PII in stored text. Older header follows. Previous header: 2026-11-08 (night). **Newer than the paragraph below:** the session log at the bottom is current
(Builder, audit log, DTMF, all 7 pen-test findings fixed, Contacts call button, Builder-made tools). The commit table in
section 2 stops at 2026-11-03; use `git log` for later work. Sidebar trimmed: Usage is now a Settings tab and Tool
history a History toggle on Your own tools (old URLs redirect). Older state follows.

Last updated (older): 2026-11-07. **Everything is committed and pushed** (`main` == `origin/main` at
`2ebef95`; working tree clean). Five commits landed after the 2026-11-03 entry: `be9720f` (2026-11-04,
CSV formula guard, frontend security headers, no public API docs, patched deps), `e233d0b` (new parrot
logo / Plus Jakarta Sans / Radix rebrand), `29d06cb` (webhook replay guard: a signed Plivo nonce is
accepted once; recordings reported to the Studio; unused aws/boto3 dropped), `3d45151` (migration 008:
Supabase public-API roles locked out, idempotent transcript lines, call search, recordings linked to
calls with 10-minute signed links; bulk-claim over-dial fixed) and `2ebef95` (Studio recording player,
transcript search, `media-src https://*.supabase.co` in the CSP, `scripts/harden_recordings_bucket.py`).
Voice is Smallest **`suri`** in English, backed up by ElevenLabs; LLM `openai/gpt-oss-20b`, effort
medium, fallback off, GPT-OSS only, no qwen. Webhooks need Plivo's V3 signature; `/ws` needs a
single-use stream token.

**Supabase URL check (2026-11-07), names and reachability only, no secret printed:**
- Root `.env` (the phone server): `SUPABASE_URL=https://mxhkhuhdhfonebyrjkfe.supabase.co`,
  `SUPABASE_SECRET_KEY` (set), `SUPABASE_RECORDINGS_BUCKET=call-recordings`. In place.
- `backend/.env`: `DATABASE_URL` (session pooler, Mumbai), `DATABASE_SSL=verify`, `DATABASE_SSL_CA` in
  place. **`SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `SUPABASE_RECORDINGS_BUCKET` are NOT set there.**
  The backend reads only its own `backend/.env`, so `GET /api/calls/:id/recording` answers **503** and
  the Studio's new recording player cannot play anything until they are added (same three values as the
  root `.env`; restart the backend). The uploads themselves (phone server to Storage) are unaffected.
- `frontend/`: no Supabase URL needed; the browser only talks to the Studio. The CSP allows
  `media-src https://*.supabase.co` in both `frontend/public/_headers` and `frontend/security-headers.js`
  (needed for the signed-link audio). The `.env.example` for the backend lists the three names, blank.
- The project URL answers (REST `401` without a key, as it should); the bucket path is not publicly
  readable. Not checked: whether `harden_recordings_bucket.py` was ever run (50 MB cap, audio types).
- Not verified live: the recording player and signed link, because of the missing backend settings.

**The Studio's database is now Supabase Postgres, `ap-south-1` (Mumbai), not local.** Project
"Adinair01's Project" under the "Kaho Ai" org, ref `mxhkhuhdhfonebyrjkfe`. `backend/.env`'s
`DATABASE_URL` points at the **session pooler** (`aws-0-ap-south-1.pooler.supabase.com:5432`,
not the transaction pooler on 6543, `db/ssl.js` refuses that one outright), `DATABASE_SSL=verify`
with `DATABASE_SSL_CA` pointed at the downloaded CA cert (`~/Downloads/prod-ca-2021.crt`), the
connection is encrypted *and* certificate-verified, confirmed by the startup warning disappearing
once the CA was set. All 7 migrations applied directly against it. **The previous local
`kaho_studio` Postgres database (with the QA test orgs/accounts from 2026-10-28, see that session's
log entry) is no longer what the backend reads from**; it still exists on disk, untouched, but is
now stale, the real org data (if any) is in Supabase now, starting empty except for whatever the
owner signs up as owner of. **Supabase Storage** also has a bucket, `call-recordings` (private),
for the new recording-upload path. **Network restrictions on the Supabase project are still open
("accessible by all IPs")**, fine while testing from a home IP, but should be locked down (an
allow-list of the deployed server's IP) before real call data lands there for real.

**The Studio is `backend/` (Node + Postgres, :8020, voice API :8021) + `frontend/` (React,
Vite :5173).** The old Python Studio (`apps/voice/admin.py`, :8001) still runs but is superseded.
The phone server reads each call's agent from the Studio (`studio_link.py`, `STUDIO_INTERNAL_URL`
/ `STUDIO_INTERNAL_TOKEN` in `.env`) and sends outcomes and transcripts back; it falls back to
`data/agents.json` if the Studio does not answer in 1.5s.

**Running right now (this session):** backend :8020/:8021 against Supabase, Vite :5173, phone
server :8765 (no ngrok tunnel re-checked this session, the previous `open-buckskin-wolverine`
tunnel may be stale). **Always mask log reads**: `sed -E 's/(token|stream|secret)=[^& "]*/\1=***/g'`.

**Built this session (2026-11-03), test-first, committed and pushed:**
- **Connected the Studio to Supabase** (DB + Storage), walked the owner through project creation,
  pooler vs. direct connection, the CA cert, and the API-keys page, see above.
- **Leads now also mirror to the Studio's database** (`877930b`): `capture_lead` reports through a
  new `CallContext.report_lead` hook (None on a local run) to a new `/internal/v1/leads` endpoint
  and `leads` table (migration 007); `GET /api/leads` lists them per org; a captured lead raises an
  Activity notification. The local `leads/*.jsonl` copy is unchanged and stays the primary record.
- **Call recordings now also upload to Supabase Storage, unmasked, as-is, the owner's explicit
  decision** (`fa89539`): `CallRecorder.close()` schedules a background upload
  (`recording_upload.py`) once the WAV is fully written; Opus-encoded via `ffmpeg` to control
  storage cost (compression only, never a content change, falls back to the raw WAV if `ffmpeg`
  is missing or fails); off the call path by construction, never raises, never retries forever.
  **Known gap, not yet closed: `RECORDING_RETENTION_DAYS` only deletes the local copy, not the
  Supabase one**, a recording uploaded today stays in Supabase Storage indefinitely unless deleted
  by hand.
- Discovered, not built this session: masked **transcripts and summaries were already flowing**
  into Postgres (`call_events`/`calls` tables) from an earlier session's work, nothing new needed
  there, it's just been pointed at Supabase instead of local Postgres since the `DATABASE_URL`
  switch.
- Verified live, not just unit-tested: a real lead posted through the real endpoint landed in the
  real Supabase table (checked by direct query); a real tiny recording went through `CallRecorder`,
  got Opus-encoded, uploaded, and was confirmed present in Supabase Storage before being deleted.
  783 voice tests + 163 backend tests pass; ruff and eslint clean. Pen-tested `/internal/v1/leads`
  live: no-auth and wrong-token both `401`, a SQL-injection payload in `phone_source` landed as
  inert text, an oversized name clamped server-side to 500 chars.

**Secrets pasted into this chat session (rotate when convenient, not urgent):** the Supabase DB
password was reset once already after being pasted (handled); the `sb_secret_...` key (Supabase's
service-role-equivalent, full privileged access, bypasses RLS) was pasted once and **has not been
rotated**, do that from Project Settings → API Keys when there's a moment, then update
`SUPABASE_SECRET_KEY` in `apps/voice/.env`.

**Owner actions open:**
0. Add the three `SUPABASE_*` values to `backend/.env` and restart the backend (recordings won't play
   until then); run `scripts/harden_recordings_bucket.py` if not yet done.
1. Rotate the `sb_secret_...` key (above) once convenient.
2. Lock down Supabase's network restrictions before real call data lands there.
3. Decide whether Supabase-stored recordings should also respect `RECORDING_RETENTION_DAYS` (gap
   above), ask Claude to build it if so.
4. Everything still open from 2026-10-28 below (QA test orgs now sit in the *old*, unused local DB
   and can be ignored or deleted at leisure; the Contacts rework / five new pages still haven't
   been reviewed in a browser; the two 2026-10-28 pen-test findings are still undecided).
5. Rotate the keys leaked earlier (Deepgram, Smallest, ElevenLabs, Cartesia, Google) and delete the
   Google key, carried over from 2026-10-28, still not done.

Owner rules (in `CLAUDE.md`, "How we build"): test-first with the red run shown; pen-test before
every push and report findings without fixing them; don't ask permission, list it at the end.

---

## 0. Working agreements with the owner (Aditya)

- **Act as senior tech lead; production accuracy, not a rough first pass.**
  Explicit timeout and defined fallback on every external call, no silent
  failures, and tests that prove the behaviour holds, not that it ran once.
- **Done means:** tests pass; latency benchmark recorded if it touches the call
  path; a PII test if it touches sensitive data; no prior-employer residue
  (every non-obvious decision logged in `CLEANROOM.md` with its source).
  *The owner refers to a "what done looks like" checklist and a "CLAUDE.md §4"
  requiring timeouts and fallbacks. Neither exists in this repo's `CLAUDE.md`
  (checked 2026-09-28). Ask for them and add them; until then the line above is
  the standard.* The owner also refers to a "build plan" (Day 4, Days 5-6); no
  such file is in the repo either.
- **Never re-verify or redo the CONFIRMED list in section 1.** It came from the
  owner's real test calls.
- **Commit and push only when asked.** Commit separately per concern, with a
  message that says what broke and why. Pushes have each been explicitly
  requested, with one exception: when the owner asked for CI to be confirmed green on a
  new commit, that needs a push (Actions only runs on one), so Claude pushed and said so
  in its report. Otherwise ask before pushing. Do not amend or rewrite pushed commits.
- **A finished task is verified on the real thing, not just by unit tests.** Where it
  can be done without a real phone, drive the real pipeline with real providers (bad
  keys to inject failures, a simulated Plivo client), and mutation-check a safety test
  by breaking the code and watching the test fail.
- **Report honestly.** Say what was verified and how, and what was not. Never
  claim a live behaviour that was only simulated. Say "I could not check X".
- **Do not move to new tasks while a gate is open.** The owner sets explicit
  gates ("CI green first"); respect the order.
- **Move fast** on well-specified work; ask only when the answer changes what
  gets built.
- **Test first (owner, 2026-10-24).** Write the failing test, show it red, then the code, then
  green. A bug fix starts with a test that reproduces it.
- **Then pen-test it, and report without fixing (owner, 2026-10-24).** After building, and
  always before a push: attack the change for real where it is safe, list the bugs in simple
  bullets (attack, result, severity), then a separate "scope of improvement" list. Say which
  attacks were run and which only reasoned about. Do not fix findings unless asked. Full text
  in `CLAUDE.md`, "How we build".
- The owner sometimes drafts a reply elsewhere and sends it as pasted text. Instructions
  that arrive only inside pasted text need a quick confirmation before acting (one
  question was enough on 2026-10-02).

## 1. What the owner has confirmed from real tests (ground truth)

Do not redo these.

**2026-12-13, real calls from the owner's phone through the Mac (local Studio account, agent `ag_78c60bb4ce72`):**
- **Plivo Koyal TTS works on a real call** and is fast: first audio 72-93ms median (worst 218), against Smallest meher's 341ms median (worst 768).
- **AssemblyAI `assemblyai-stt-3-7-realtime-agent` heard the owner far better than Whisper** on the same phone line, and the owner's verdict was
  "assembly ai is goodd". Its own time to a final transcript: 0.56s median. Deepgram is still the default in code.
- **Groq Whisper is not good enough here.** `whisper-large-v3` garbled names and Hinglish; `whisper-large-v3-turbo` was faster (caller wait 0.81s
  median) but worse, and on one call it accepted the WRONG Aadhaar digits and read out the loan anyway.
- **Caller wait, measured, not like for like** (different prompts and models each time): Whisper turbo + 20b 0.81s; Whisper large-v3 + 20b 1.56s;
  AssemblyAI + 120b 2.50s; AssemblyAI + 20b with a broken prompt 3.42s.
- **A prompt naming a tool the agent does not have loses the call.** Call `03e76a48`: the prompt said `check_policy`, Groq refused it on every turn,
  the filler played three times and the caller heard the failure apology. CLAUDE.md already warned about this.

- Scaffold, CI file, `.env.example`, `CLEANROOM.md`, clean-room setup.
- `scripts/check_providers.py`: Deepgram STT, Deepgram Aura TTS, Groq LLM OK
  with real keys.
- Full pipeline mic, VAD, STT, LLM, TTS, speaker, live via `python apps/voice/main.py`.
- Per-turn latency logging and `scripts/latency_summary.py`, validated on real
  conversations.
- LLM `qwen/qwen3.8-27b` (0.26s avg vs 0.64s on gpt-oss-120b) via `GROQ_MODEL_ID`.
- `VOICE_RULES` trimmed about 51% with no quality regression.
- `VAD_STOP_SECS` configurable (0.25s default); barge-in confirmed on real speech.
- Sarvam Bulbul as a TTS option: Hindi works, 0.716s vs Aura 0.781s time to first
  audio, hi-IN and en-IN switching works live. The owner does **not** like
  Sarvam's default Hindi voice, hence Smallest AI below. **Sarvam is ruled out**
  (owner, 2026-10-02); the code stays, unused.
- `PortableGroqLLMService` (developer to user role rewrite) fixes the qwen crash on
  interruption; committed and pushed (`4c89535`).
- **2026-10-11, owner's own local mic/speaker test calls.** First run looked badly broken
  (self-interrupting, mangled transcript); root cause was acoustic echo from open
  speakers into the mic on one machine (confirmed from the transcript: "user" turns were
  literally the agent's own last sentence), not a pipeline bug, fixed by using
  headphones, no code changed. Second run with headphones was clean: real conversation,
  correct barge-in, no echo. Latency that run: STT avg 0.58s, LLM avg 0.40s, TTS avg
  0.53s (`scripts/latency_summary.py`). In that same run the model called `end_call` on
  "Are they recording you to think what I'm saying?", a live-found bug, fixed this
  session (see section 9).
- **2026-10-15/16, the first real phone calls.** Plivo credentials, the number
  `+918065520552` (KYC done) and an ngrok tunnel all arrived and work. Four real calls:
  one inbound (`9d9b8f89`, 9s, notice and greeting heard, then the caller hung up) and
  outbound `7bdd07c8` (92s), `93d0957f` (163s) and `f4743723` (to the owner's co-founder,
  the owner called it "great"). The `start` event parsing written from memory in
  `server.read_start` handled a real event correctly, and the real Plivo hang-up works
  (`Successfully terminated Plivo call`). Recording, masked transcript, summary, barge-in,
  the filler and the qwen fallback were all exercised live.
- **Smallest AI is live and speaks Hindi.** The owner heard the `meher` voice and chose
  it. Fastest TTS measured here: TTFB 0.158-0.202s, TTFA 0.278-0.315s. Devanagari and
  code-switched Hinglish both verified against the live API.
- **The agent is Aayushi, calling from Kaho AI** (owner's decision, 2026-10-16), heard on
  a real call: "Hello, I'm Aayushi, calling from Kaho AI."
- **The LLM fallback to `qwen/qwen3.8-27b` is back on** (owner's decision, 2026-10-15) and
  proven live: six `llm_fallback` events on `93d0957f`, each a 429 retried on qwen.

- **2026-10-24, Cartesia call (`ad57ba2c`, outbound to the owner, 115s).** The owner called it
  "perfect". Cartesia **Neha** (`47f3bbb1-e98f-4e0c-92c5-5f0325e1e206`) is now the default voice
  (owner's decision), replacing Smallest `meher`. Hindi on a real call worked: the owner asked for
  Hindi only and the agent stayed in Hindi; 4 barge-ins all stopped the agent; "Ok. Thank you."
  ended the call. Recording, masked transcript and summary were all written.
- **Groq Developer plan is permanent (owner, 2026-10-24).** 250K TPM from the live headers; zero
  429s and zero fallbacks across 21 completions on `ad57ba2c`.

- **Two calls to Ayushi, the co-founder (2026-10-24, `4f6452c9` 147s and `188ae535` 84s).**
  Second call: caller wait 797ms avg (fastest yet). Both exposed real bugs (section 6 item 15).
- **GPT-OSS only, 120b primary (owner, 2026-10-24).** "Don't use Qwen for right now."

## 2. Repository state

Work on branch `dev`; `main` is what deploys (see the newest header). Remote `origin` =
`github.com/ciphera125/KahoAi`, **public** since the deploy (the server pulls it anonymously).
`gh` is installed but prints nothing in Claude's sandbox, so read Actions in a browser. **Claude can read
Actions runs and logs through the owner's logged-in Chrome** (the Claude in Chrome
tools): open `https://github.com/ciphera125/KahoAi/actions`, screenshot the run list,
and open a run and then its job to read a failing step's log. Runs take about a minute;
close the tab afterwards. For a big log, use the job's gear menu, "View raw logs"
(`/ciphera125/KahoAi/commit/<full sha>/checks/<job id>/logs`), and search it in the page
with the javascript tool (`document.body.innerText`); the extension blocks output that
contains URL query strings, so strip those. "Cancel workflow" is a plain form post, no
confirm dialog.

A CI-like machine for reproducing: `git archive HEAD` into a scratch dir, then
`docker run -d --name kaho-ci --cpus=2 -v <dir>:/repo -w /repo python:3.11 sleep infinity`,
`docker exec kaho-ci bash -c "apt-get update && apt-get install -y portaudio19-dev && pip install
-r apps/voice/requirements-dev.txt"`, then run ruff and pytest inside. `docker update
--cpus=0.7 kaho-ci` emulates a loaded runner. It reproduced the CI test failure exactly.

Commits this project, newest first (not exhaustive before `1573a09`, see git log directly):

| Commit | What |
|---|---|
| `6d38dc7` | Supabase Storage in numbered folders (1-recordings ... 9-call-records); user lists; no PII in stored text; system check |
| `308e373` | Contacts bulk actions and the Calls list no longer fail silently |
| `df0776e` | Kaho Builder: no invented addresses, unknown kinds mended, history with edit, tool log |
| `fa89539` | Call recordings also upload to Supabase Storage, unmasked, as-is (owner's decision) |
| `877930b` | Leads captured on calls also mirror to the Studio's database (`leads` table, migration 007) |
| `aa1a372` | Frontend: shared tag cache, a logo component, a `/settings` route alias |
| `4f370ce` | Background Plivo-sync runner: Dashboard outcomes stay current without a manual sync |
| `4c3e54d` | `CallHealth` reports provider failures to the Studio's Error Logs |
| `260932f` | Handoff: Studio production-readiness pass (security, new endpoints, five new pages) |
| `3a1c34e` | Contacts: tabs, bulk actions, consent column; Dashboard: retry state, live-call indicator |
| `2040ab1` | Five new sidebar pages: Tool Calls, Tags, Error Logs, Settings, Live |
| `8e857ce` | SignIn: inline field-level errors and a submit-button spinner |
| `7df7223` | Tool-call history and active-call endpoints |
| `1ad4184` | Contact consent tracking (TRAI/DND) and a voice-service error log |
| `84f05d4` | Security hardening: role-gated bulk calls/role changes, SQL-injection-proof column whitelists, perf indexes |
| `786033a` | Docs and handoff: every finding of 2026-10-25 fixed |
| `b30bc72` | Legacy import works again, into one organization |
| `b80c1a5` | Bulk calls: no repeat calls, TRAI hours by default, the caller number checked, fair slots |
| `277094a` | Phone server logs mask `token=`, `stream=` and `secret=` |
| `3ef580e` | Handoff: CI #47 green on `b117c46`; what is still owed |
| `b117c46` | Handoff: what was built, measured and found this evening; test data left; owner actions |
| `1573a09` | Docs: Studio-driven calls, bulk calls, concurrency, Supabase, organizations |
| `ddd75bc` | Studio UI: contact editor, bulk calls page, hover/pinned sidebar, organization switcher, phone layouts |
| `f472858` | Several organizations per account (memberships, session org, create/switch/join) |
| `8c7ace3` | Supabase TLS (db/ssl.js); transaction pooler refused; also carries the BULK_* settings |
| `a0cf533` | Bulk calls (BulkCall, bulkRunner, calling.js shared with single calls); its tests need f472858's helpers |
| `bf13836` | Phone server reads agents from the Studio and reports outcomes/transcripts back (studio_link.py) |
| `6f55232` | Caching the notice can never stop the server from starting (warm-up catches SystemExit; CI was red without keys) |
| `ce6bbd3` | Docs: voice Suri, "KahoAI", fast opening, webhooks, pins |
| `6d0e90e` | Calls: fast opening (`notice_audio.py`), voice failover in `CallHealth`, Plivo V3 signatures, stream tokens, conversation filters |
| `e84891f` | Studio redesign: IBM Plex, light/dark tokens, Operate/Configure sidebar |
| `55c834f` | `.env.example` restored as a template; `test_env_example.py` fails on a real-looking key |
| `a0fb8e0` | Google TTS removed; ElevenLabs is the backup voice; Cartesia on hold |
| `bb555a4` | Dependencies pinned in `constraints.txt` (pipecat-ai 1.12.0, openai 3.19.2); CI green again |
| `823d491`..`abc9374` | Kaho AI Studio, then the medium and low pen-test fixes and their docs |
| `6304f5c`..`2a2a967` | Cartesia provider, "into" as multiplication, rules, Google Chirp (since removed), safer tools, live captions |
| `6b3b150` | CLEANROOM rows + handoff update after the first real phone calls |
| `bed7be2` | `LLM_FALLBACK_MODEL_ID` back to `qwen/qwen3.8-27b` (owner's decision); docs only, the mechanism was untouched |
| `fa1c7fa` | Persona identity: the agent is Aayushi, calling from Kaho AI; "not a business" reframed as sourcing |
| `291b5dc` | `check_providers.py` calls `ensure_ca_bundle()`, so the Smallest check stops failing falsely on macOS |
| `04f4c6f` | Turn-phase timings (`turn_detection`, `reply_after_turn`, `caller_wait`), the wait Pipecat's metrics cannot see |
| `fe4d08e` | The missing-config test no longer reads the real `.env` (it only passed while those lines were blank) |
| `1c8ccee` | `end_call` no longer fires on a stall, a repeat, or alongside text inviting the caller to continue |
| `4e28b58` | HANDOFF.md update (model pin, end_call fix, Groq logging, `/ws` rate limiting) |
| `eeef867` | `/ws` rate limiting: per-IP per-minute cap and a global concurrent cap (`rate_limit.py`), ahead of any pipeline work |
| `05f42d5` | Every Groq API call appended to `logs/groq_usage.log` (`groq_usage.py`): timestamp, caller, model |
| `c0172d4` | `end_call`'s tool description tightened so a question about recording/privacy no longer ends the call |
| `f36d5ae` | LLM pinned to `openai/gpt-oss-20b` only; `LLM_FALLBACK_MODEL_ID` defaults to `off` (no second approved model) |
| `531ae05` | HANDOFF.md update (confirm push and CI #32 green, build-plan review and Plivo setup steps given) |
| `bfc5b0c` | HANDOFF.md update (end_call deadlock and LLM request timeout closed) |
| `02b03d2` | The Groq LLM request gets its own timeout (`LLM_REQUEST_TIMEOUT_SECS`, default 6s) and `max_retries=0`, so a stall is seen and falls back at once instead of waiting on the OpenAI client's 600s default |
| `dc9f891` | A successful `end_call` skips the follow-up LLM reply (`ends_call=True`, `run_llm=False`): closes the deadlock where that second request could hang behind the hang-up |
| `03c01b7` | HANDOFF.md update (CI green on `cb7771b`, run #31) |
| `cb7771b` | HANDOFF.md update after recording, retention, the notice and the hung-LLM fix |
| `c11d7c2` | Recording tests hold under CI load (speaking signals, compare structure not bytes); pytest `faulthandler_timeout`; CI job `timeout-minutes: 15` |
| `1d6c4d7` | Recording notice: "This call may be recorded." before the greeting; caller muted until it has played |
| `e37a64e` | `RECORDING_RETENTION_DAYS` (60): expired recordings deleted at start and hourly; files renamed `<id>.recording.wav` |
| `0c74c53` | A hung LLM no longer silences the call: filler pushed from the LLM, apology behind an interruption, call cancelled once the apology is heard, speech signals counted once |
| `1a04ecb` | Call recording (`recording.py`): stereo WAV per call, written in chunks without moving either side |
| `1cdd6a3` | HANDOFF.md stale notes fixed |
| `daa7b20` | HANDOFF.md update (CI green on `2c7418c`) |
| `2c7418c` | Transfer-to-human and webhook tools, spoken filler for a slow reply, startup warm-up, region warning, `scripts/talk.py` |
| `6819dc2` | Interruption filter (`interruptions.py`): coughs and backchannel no longer interrupt the agent |
| `af8e967` | LLM fallback: a qwen 429/5xx retries the turn on `openai/gpt-oss-20b` before the apology |
| `9ee23d5` | HANDOFF.md update |
| `c43c24a` | `scripts/call.py`: dial out through Plivo into the same pipeline (+ docs, tests, `.env.example`) |
| `80fa24a` | Hard max call duration (`duration_limit.py`); outbound params on `/answer` and `/ws`; `personas.py`; `sales` persona |
| `481621e` | HANDOFF.md update |
| `1064e67` | Provider failure no longer leaves the caller in silence (`resilience.py`, backup TTS, apology, response deadline) |
| `4961b56` | Summary retries on 429/5xx/timeouts within a deadline, marker file on failure |
| `644a256` | HANDOFF.md |
| `a4e68f4` | CI: install PortAudio so `pip install` can succeed |
| `0ead791` | `capture_lead` tool; persona updates; `/answer` reads `From` from the POST form body |
| `1fdbf3b` | Tool-calling framework (`tools.py`), `end_call`; aiohttp CA fix |
| `eb80de9` | Post-call summary (`summary.py`) |
| `0f4ff0a` | Masked call transcripts (`masking.py`, `transcript.py`) |
| `e8025e0` | Plivo inbound telephony (`server.py`), shared `build_worker()` |
| `8321073` | Smallest AI as a TTS provider |
| `4c89535` | Qwen interrupt-crash fix (pre-existing) |

As of 2026-11-03, `main` is level with `origin/main` at `fa89539`. At the start of this session
`origin/main` was already at `260932f`, the 2026-10-28 work had been committed and pushed by the
owner or another session between then and now, ahead of this handoff file catching up with it (the
2026-10-28 entry below still describes it as uncommitted; it was not, by the time this session
started). This session added four more commits on top and pushed twice, on request: first
`4c3e54d`..`aa1a372` (error-reporting, Plivo-sync runner, frontend tag cache), then `877930b` and
`fa89539` (leads and recordings to Supabase). No CI run confirmed for either push this session (not
asked to check); confirm via the Actions page before relying on that.
Earlier: `main` was level with `origin/main` at `786033a` (the 2026-10-25 evening findings fix)
before the 2026-10-28 work landed. Before that: pushed through `eeef867`, level with
origin (2026-10-12). **CI #34 is green** (1m12s),
confirmed by screenshot of the Actions page; one run covers the whole push (`f36d5ae`
through `eeef867`), since GitHub Actions fires once per push, not once per commit.

Earlier: CI: green through #26 (`daa7b20`).
#27 (`1a04ecb`), #28 (`0c74c53`)
and #30 (`1d6c4d7`) failed on `test_writing_as_the_call_goes_changes_nothing_in_the_recording`
alone (#30: 1 failed, 298 passed). #29 (`e37a64e`) hung inside `tests/test_recording.py`;
Claude cancelled it after 22 minutes. `c11d7c2` fixed the flaky test and added a
`faulthandler_timeout`/15-minute job ceiling for the hang; before pushing, re-verified the
full CI steps (ruff + 299 tests) and looped `tests/test_recording.py` 5x at 2 CPUs and 5x at
0.7 CPUs in the CI-like container (10/10 passed, no hang). Pushed as `c11d7c2` + `cb7771b`;
**CI #31 is green** (1m24s), confirmed by screenshot of the Actions page. Then `03c01b7`,
`dc9f891` and `02b03d2` (the `end_call` deadlock and LLM request timeout, see below) and
`bfc5b0c` were pushed together; **CI #32 is green too** (1m24s on `bfc5b0c`), also confirmed
by screenshot. Earlier: green on #18 to #21 and #23 to #25; #15 to #17 and earlier-red runs
were the pyaudio failure. Check `git log origin/main..` at the start of a session.

**State on 2026-12-20:** `origin/main` and `origin/dev` at `acb0ae1`; local `dev` ahead by the handoff commit.

## 3. What exists (file map)

```
apps/voice/main.py       build_worker(transport) = the whole pipeline; local mic entrypoint
apps/voice/server.py     FastAPI: POST/GET /answer (Plivo XML), WS /ws (audio); token-gated
apps/voice/tools.py      decorator tool registry; end_call, capture_lead, transfer_to_human, call_webhook
apps/voice/interruptions.py  which caller sounds may interrupt (words only; backchannel ignored)
apps/voice/ambience.py   what the caller hears behind the agent: none, home or call_center, generated in code at the
                         transport's own rate (the agent's Call setting; BACKGROUND_SOUND only when there is no agent)
apps/voice/backchannel.py  short sounds while the caller talks ("जी", "mm-hmm"); OFF unless BACKCHANNEL=on
apps/voice/voicemail.py  an outbound call that reached a machine is hung up, following the agent's own
                         "If an answering machine picks up" setting; Plivo decides the same thing when it dials
apps/voice/pronunciation.py  PRONUNCIATIONS respells words between the model and the voice (word edges are lookarounds,
                         not \b: a Devanagari vowel sign is not a word character to `re`)
apps/voice/koyal_tts.py  Plivo Koyal over its realtime websocket, and VOICES: meera, ritika (women), aman (a man)
scripts/voice_samples.py  records the Studio's voice previews into frontend/public/voices/*.wav (billed, ~Rs 0.12)
frontend/src/voicePreviews.js  fetches those three clips when the app loads, so Preview plays at once
scripts/talk.py          local mic/speaker run, same as apps/voice/main.py
apps/voice/masking.py    Aadhaar/PAN masking (any 12 digits; AAAAA9999A)
apps/voice/transcript.py CallTranscript: only writer of call content; masks in write()
apps/voice/stt_options.py  what is sent to Deepgram on connect: keyterms (agent's first, token budget), language hints,
                         the organization tag and call/agent labels; every value checked, a bad one dropped (2026-11-22)
apps/voice/number_confidence.py  a doubted number (Deepgram word score under STT_NUMBER_MIN_CONFIDENCE, default 0.65) gets a
                         note for the model to ask again; CallTranscript strips the note before storing (2026-11-22)
frontend/src/keyterms.js  the agent Settings box "Words to listen for": one per line to a list and back
apps/voice/recording.py  CallRecorder: call audio to recordings/<id>.recording.wav (NOT masked); retention;
                         since 2026-11-03 also schedules a background Supabase Storage upload (upload=)
apps/voice/recording_upload.py  new 2026-11-03: posts a closed recording to Supabase Storage, Opus-encoded
                         via ffmpeg when available, falling back to the raw WAV; off the call path
apps/voice/studio_link.py  the phone server's link to the Studio: call config in, outcomes/transcript/
                         errors/leads out; since 2026-11-03 also report_lead()
apps/voice/summary.py    post-call LLM summary of the MASKED transcript; retry + failure marker
apps/voice/duration_limit.py hard max call duration, enforced by a timer beside the pipeline
apps/voice/personas.py   safe persona lookup by name (names arrive from the network)
scripts/call.py          dial out via Plivo: --number, --agent, --max-duration, --dry-run
apps/voice/resilience.py CallHealth: what happens when STT/LLM/TTS fails mid-call; safe_reason
apps/voice/groq_usage.py append-only log of every Groq API call (logs/groq_usage.log): timestamp, caller, model
apps/voice/rate_limit.py ConnectionLimiter: /ws's per-IP-per-minute and global-concurrent caps, ahead of any pipeline work
apps/voice/prompts/      default.md (with "Leaving details"), example_clinic.md, sales.md (generic outbound template)
apps/voice/tests/        783 tests (pipeline_fakes.py: provider stand-ins for build_worker tests)
backend/src/models/Lead.js  new 2026-11-03: leads table (migration 007), mirrors capture_lead's local copy
backend/src/routes/leads.js, src/controllers/leadController.js  GET /api/leads; POST handled in internalController
scripts/                 check_providers.py, latency_summary.py, bench_llm_tts.py, ...
logs/turns.jsonl         per-turn timings        (gitignored)
logs/groq_usage.log      every Groq API call: timestamp, caller, model (gitignored)
logs/calls/<id>.jsonl    masked transcript, <id>.summary.json   (gitignored)
leads/<date>.jsonl       captured leads          (gitignored; holds names/numbers)
recordings/<id>.recording.wav  call audio, caller left, agent right (gitignored; unmasked; 60 days
                         locally; since 2026-11-03 also uploaded unmasked to Supabase Storage
                         bucket call-recordings, which the 60-day retention does NOT yet reach)
frontend/src/components/motion/  shared motion (motion 14.9.1): tokens in motion.js (SPRING, KNOB, MAGNET, POP, FADE), Switch, HoldButton,
                         Magnetic, GlideTabs, skeletons, ProgressButton, ActionMenu/DropPanel, SearchExpand. NOT used on any page yet
scripts/capped.mjs       test runner with a memory and time cap; `npm test` in frontend/ and admin/ goes through it
CLEANROOM.md             decision log with sources; add a row for every non-obvious choice
```

Pipeline: `transport -> Deepgram STT -> [FollowCallerLanguage] -> user aggregator ->
Groq LLM -> TTS (optionally a failover pair) -> transport -> assistant aggregator`. `TTS_PROVIDER` is one of
deepgram, elevenlabs, sarvam, smallest, cartesia. This deployment's `.env` uses `cartesia`
(Neha, `CARTESIA_LANGUAGE=hi`, model default `sonic-3.6`), with **no `TTS_FALLBACK_PROVIDER`**.
The code's own default when unset is still `deepgram`. Tools are enabled by `TOOLS_ENABLED`
(default `end_call,capture_lead`).

`GROQ_MODEL_ID` is pinned to `openai/gpt-oss-20b` only (owner's decision, 2026-10-12); do
not change it to `qwen/qwen3.8-27b` or any other Groq model without asking first.
**Superseded 2026-10-24 (end of session):** `GROQ_MODEL_ID=openai/gpt-oss-20b`,
`GROQ_REASONING_EFFORT=medium`, `LLM_FALLBACK_MODEL_ID=off`; GPT-OSS only, no qwen (owner).
`CARTESIA_LANGUAGE=en`. The Groq account is on the Developer plan: 250K TPM from the live headers
on 2026-10-24. `/ws` is rate-limited right after the `WEBHOOK_SECRET` check, before any pipeline
work: `WS_RATE_LIMIT_PER_MINUTE` (default 5, per IP) and `WS_MAX_CONCURRENT_CALLS` (default
10, across every IP), a safety net, not the real guard (Plivo signature validation is
still open, section 6).

## 4. Verified by Claude (simulated or offline, NOT real phone calls)

- **Supabase wiring (2026-11-03), against the real cloud project, not a mock, but still not a
  real phone call.** Migrations applied directly to Supabase Postgres (`ap-south-1`) over the
  session pooler with a CA-verified TLS connection; the backend served real HTTP requests against
  it (auth/session gating checked). A lead posted through the real `/internal/v1/leads` endpoint
  was confirmed present in the real `leads` table by direct query afterward. A real small WAV was
  driven through the actual `CallRecorder` class, Opus-encoded by the actual `ffmpeg` on this
  machine, uploaded through the actual `recording_upload.upload_recording`, and confirmed present
  in the real `call-recordings` Supabase Storage bucket, then deleted. The Storage REST API's
  exact shape (`POST /storage/v1/object/<bucket>/<path>`, `Authorization`+`apikey` headers both set
  to the secret key, `x-upsert: true`) was confirmed against the live API with throwaway probes
  before being written into code, not assumed from memory. **What this does NOT cover:** no real
  phone call has gone through this path yet, `report_lead`/`recording_upload` are wired from
  `server.py`'s real `_run_call`, but only exercised directly in these tests and the throwaway
  script, not via an actual Plivo call reaching `build_worker`. Also unverified: whether a
  multi-megabyte recording from a long real call uploads within a caller-invisible time (tested
  only with a ~4KB/1s clip); Opus encoding quality on real speech (tested only with a sine tone).
- 299 tests pass locally (Python 3.13) at `c11d7c2`; ruff clean. In the CI-like Linux 3.11
  container, the previous version of one recording test was flaky (failed in up to half the
  runs); its replacement passes locally but was not looped in the container (interrupted)
  and has not run on GitHub.
- The server, driven by a **simulated Plivo client** over `/ws` with
  Deepgram-synthesised 8kHz mu-law speech: greeting audio returns as `playAudio`;
  hangup tears the pipeline down; the transcript is written; the summary works
  against live `qwen/qwen3.8-27b`; `end_call` was called by the model and ended
  the call; `capture_lead` saved a lead in 2 of 4 live runs.
- A spoken Aadhaar arrives split across turns ("2 3 4", "5 6 7", ...). Per-turn
  masking leaked it in pieces; fixed by holding number-like fragments and masking
  them as one run. Verified live: no digit or PAN letter reached disk.

- **Provider failure, live, with deliberately bad keys through the phone path**
  (simulated Plivo client, real Deepgram/Sarvam/ElevenLabs/Groq):
  primary TTS dead with a backup -> failed over and audio was delivered; STT dead
  -> spoken apology and hang-up attempt in 6s; every TTS dead -> the call ends in
  2.9s with the line left open (`Leaving the call open for Plivo's own apology`).
  The third scenario failed on the first run (37s of silence) and was fixed; the
  three-scenario harness is in the session log below if it needs repeating.
- Summary retry: verified live only for the non-retryable path (bad key -> 401, no
  retry, marker written). The 429 path is covered by unit tests with an injected
  clock, not yet seen against a real 429 after the change.
- Backup-TTS switcher latency: no visible cost (TTS time-to-first-audio 0.51s vs
  0.56s; 4 samples each, one run each; not a rigorous benchmark).

- **Max duration, live through the real pipeline:** asked for 9999s, clamped to the
  10s server ceiling, cut off at 10.0s (the simulated client would have gone on for
  40s); logged, `max_duration_exceeded` in the transcript, pipeline cancelled, stream
  closed. Testing it found and fixed two defects (see the CLEANROOM row). The
  hang-up step correctly reports `failed ... 401` with fake credentials.
- `scripts/call.py`: input validation, dry run, preflight, dial request shape, error
  mapping, no-retry-on-unknown-outcome and confirmation are covered by tests with a
  mocked network. **It has never dialled a real number or fetched a real tunnel URL.**

- **LLM fallback (`af8e967`):** a 429 on qwen retries the turn on gpt-oss-20b under a 3s
  deadline, logged and recorded as `llm_fallback`; 7 tests through Pipecat's real
  request path with the HTTP client stubbed, mutation-checked. The 429 is injected; a
  real one was seen once in the benchmark run. Covers a qwen-specific failure only, not
  a Groq-wide outage (same account and key): accepted gap.
- **A/B of models (2026-09-29):** gpt-oss-20b median 0.57s to first token vs qwen 0.40s,
  so qwen stays the default (see CLEANROOM).
- **Interruptions (`6819dc2`):** while the agent speaks, only STT words interrupt; the
  VAD alone (a cough) and backchannel ("okay", "hmm", "haan", "theek hai", Devanagari
  too) do not. 22 tests run a real LLMUserAggregator; mutation-checked. NOT measured on
  real speech: an interruption now waits for STT words (a few hundred ms) instead of the
  first VAD frame, and the backchannel word list is our own judgement. Tune with
  `INTERRUPT_MIN_WORDS`, `INTERRUPT_IGNORE_WORDS`, `INTERRUPT_FILTER=false`.
- **Tools added:** `transfer_to_human` (destination is `TRANSFER_NUMBER`, never the model's
  choice; `/transfer` route returns `<Dial>` XML; Plivo's transfer request tested against a
  local server only) and `call_webhook` (fixed `TOOL_WEBHOOK_URL`, https only, no redirects,
  6s deadline, masked). Both are off unless named in `TOOLS_ENABLED`.
- **Filler line:** a reply slower than `FILLER_AFTER_SECS` (3) gets `FILLER_MESSAGE` once; its
  audio does not disarm the response deadline. Unit tests, mutation-checked; never heard on
  a real call.
- **A hung LLM request (fixed 2026-10-02).** Reproduced live first, through the phone server
  with the Groq client pointed at an endpoint that never answers: the caller heard nothing
  for 45s and the call never ended, because the filler, the apology and the EndFrame all
  queued behind the request, and Pipecat would not act on a cancel until that EndFrame got
  through. Also found: observers see each "bot started speaking" at every hop and in both
  directions, so a filler that really played would have stopped the deadline. Now the filler
  is pushed from the LLM's place, the apology goes in behind an interruption that cancels the
  request, the call is cancelled once the apology has been heard, and each start/stop counts
  once. Same live run after the fix: filler heard at 5s and 15s, apology at 22-26s, line
  closed at 28s. `tests/test_hung_llm.py` drives the real `build_worker` wiring with a hung
  LLM; four mutations, all caught.
- **Warm-up:** server start loads the VAD/turn models (about 50ms per call anyway) and makes one
  free Groq request; verified live. Does not pool provider connections across calls.
- **Call recording (2026-10-02):** every call to `recordings/<id>.recording.wav`, stereo (caller left,
  agent right), 8kHz on the phone path, written in 5s chunks. Pipecat's own chunking was
  measured to insert gaps and drift (see CLEANROOM), so ours hands over only audio both sides
  cover: the same as writing at the end (byte-identical when frames arrive in the same order;
  on a busy machine the sides can line up a frame differently). Live through the phone server, simulated Plivo
  client, real Deepgram and Groq: a 42.7s call gave a 42.5s file; both sides line up with what
  the client sent and heard, no drift; `recording_saved` precedes `call_end`; the summary still
  runs. Unwritable folder, live: one `recording_failed` line and the call carried on normally.
  TTS first audio 0.51s avg with it (4 turns) vs 0.53s without (6); not rigorous. 15 tests;
  six mutations, all caught.
- **Recording notice (2026-10-02):** every recorded call opens with `RECORDING_NOTICE` ("This call
  may be recorded."), word for word, then the greeting is asked for once it has played, so the
  two are separate stretches of speech and the deadline still watches the greeting. The caller
  is muted until the notice has played (Pipecat's `MuteUntilFirstBotCompleteUserMuteStrategy`),
  so an early "hello?" cannot cancel it. It stays out of the LLM context; the greeting
  instruction says it was said; the transcript gets `recording_notice_played`. Live through the
  phone server: notice heard 1.6-3.1s, greeting 4.0s, a "Hello?" at connect ignored, and with a
  hung LLM: notice, filler, filler, apology, call ended at 29.6s. Five mutations, all caught.
- **Recording retention (2026-10-02):** `RECORDING_RETENTION_DAYS` (default 60). The phone server
  deletes expired recordings at start and hourly; a local run at start. Only `*.recording.wav`
  directly in the folder, never through a symlink; a file that cannot be deleted is logged and
  skipped; an invalid value stops startup. 15 tests; seven mutations, all caught. Not yet run
  against a real 60-day-old file (tests age files with `os.utime`).
- **The `end_call` deadlock, closed (2026-10-05).** The cause: a successful `end_call` result is
  truthy, so Pipecat's own context aggregator queued a second LLM completion to let the model
  reply after the tool result (`_handle_function_call_result` in
  `llm_response_universal.py`), a second request on the same hung-prone LLM, with no one left
  to hear it, that would block the graceful `EndFrame` behind it if it ever hung. Tools can now
  be marked `ends_call=True` (only `end_call` is); on success the wrapper passes
  `FunctionCallResultProperties(run_llm=False)`, skipping that request entirely. A failed
  `end_call` (no `hang_up` hook) still gets the normal follow-up, since the call goes on.
  3 new unit tests on the tool wrapper, mutation-checked (reverting the suppression fails the
  success-path test). Not re-verified live end to end (no real Plivo call yet); the mechanism
  is read directly from Pipecat's source, not re-derived from a guess.
- **The LLM request's own deadline (2026-10-05).** The OpenAI client's defaults are a 600s
  timeout and up to 2 silent retries on a timeout or connection error (the 11s time-to-first-
  token seen live on 2026-10-02 with nothing logged was this). `PortableGroqLLMService.
  create_client()` now builds its client with `timeout=LLM_REQUEST_TIMEOUT_SECS` (default 6s,
  under the 10s response deadline) and `max_retries=0`, so a stall raises once instead of after
  quiet retries and `get_chat_completions` can fall back to gpt-oss-20b at once.
  Verified against a real hung socket (accepts, never answers): a standalone script confirmed
  the client raises in 0.53s against a 0.5s configured timeout (not the 600s default); 4 tests
  cover the client's own config and the hung-socket path, mutation-checked (restoring the old
  timeout/retries makes the hung-connection test hang instead of pass). Not yet seen against a
  real Groq stall; the only live 11s stall was before this fix.
- **`end_call` no longer fires on a question (2026-10-12).** Live-found: the owner's own test
  call asked "are you recording this?" and the model hung up. The tool's description (shared
  across every persona, not persona-specific) was tightened: an explicit ending signal only,
  the exact failure phrase named as a negative example, and "ask, don't guess" for anything
  ambiguous. Not yet re-verified live (needs the owner to say the same phrase again); the
  owner's next local test call is the way to confirm it.
- **Groq usage logging (2026-10-12).** Audited the whole codebase for anything that could call
  Groq without the owner starting it: no cron/interval/scheduled job does, and every existing
  retry (summary.py's 4-attempt backoff, the LLM fallback) was already bounded, so neither
  needed a cap added. Added `groq_usage.py`: every real Groq call appends one line to
  `logs/groq_usage.log` (timestamp, caller, model). Wired into all five call sites found (the
  live per-turn LLM call and its fallback, the post-call summary, the startup warm-up, and the
  two manual diagnostic scripts). Verified live: ran `check_providers.py` for real and got the
  expected single log line. 4 unit tests, mutation-checked.
- **`/ws` rate limiting (2026-10-12).** Two independent, in-memory, no-I/O limits ahead of any
  pipeline work: `WS_RATE_LIMIT_PER_MINUTE` (default 5, per IP, a rejected attempt doesn't
  count against the quota) and `WS_MAX_CONCURRENT_CALLS` (default 10, across every IP). A
  rejection closes with code 1013 and logs the IP and which limit fired. `stream()` was split
  into itself (auth + rate limit gate) and a new `_run_call()` (the actual pipeline work) so
  tests could exercise the gate against the real FastAPI route without needing a real pipeline
  (`build_worker` needs live provider keys). 14 unit tests on the limiter itself + 6 integration
  tests against the real `/ws` route (normal connection passes through; per-IP rejection and its
  close code; the rejection log's content; global-cap rejection; a rejected attempt never holds
  a concurrent slot). Mutation-checked: disabling the limiting logic fails 10 of these tests.
  Flagged to the owner: the 5/minute default is a guess, and a weak signal for real traffic
  specifically, since Plivo's media connections come from a shared IP pool, not the caller's
  own address, the global cap is the one that actually bounds concurrent Groq usage. This is
  a safety net; it is not the Plivo webhook signature validation still open in section 6, and
  does not touch the existing `WEBHOOK_SECRET` check.

- **Groq Developer plan (2026-10-24).** One 5-token request; live headers
  `x-ratelimit-limit-tokens: 250000`, `x-ratelimit-limit-requests: 500000` (was 8,000 / 1,000).
  No call has been made on the new plan yet, so "no more 429s or fillers" is expected, not seen.
- **Cartesia TTS (2026-10-24).** `TTS_PROVIDER=cartesia` builds Pipecat's `CartesiaTTSService`
  from `CARTESIA_API_KEY`, `CARTESIA_VOICE_ID` (required), `CARTESIA_MODEL_ID` (default
  `sonic-3.6`), `CARTESIA_LANGUAGE` (e.g. `hi`), `CARTESIA_SPEED` (0.6-1.5, else startup stops).
  It follows the caller's language like the other multilingual voices
  (`MULTILINGUAL_TTS_PROVIDERS`, decided in `voice_follows_caller_language()`), and can be a
  `TTS_FALLBACK_PROVIDER`. Built test-first: 12 tests in `test_cartesia_tts.py` and 7 in
  `test_check_cartesia.py`, each shown red before the code; four mutations caught (the first
  version of the language-follow test missed one and was rewritten). Live: `TTS_PROVIDER=cartesia
  python scripts/check_providers.py` passes. Benchmark (scratch script over each raw websocket,
  owner's Mac, 6 requests each, Hindi and Hinglish, time from send to first audio): Cartesia
  median 0.082s, Smallest median 0.178s. Small and from India-to-wherever, not from the pipeline.
  Live probes: 8kHz output works; wrong key gives HTTP 401 with no key in the text; unknown
  voice and empty text return `type: error` replies; a 5,000-character request is synthesised
  in full; **the 3rd to 6th concurrent connection get "You have reached your concurrency limit
  of 2"**. The owner chose **Neha** (`47f3bbb1-e98f-4e0c-92c5-5f0325e1e206`); other Hindi
  voices tried: Meera `a81fccdc-5595-4dfc-ae76-4de6a515b8a2`, Siya
  `4459a9a5-69d6-4680-b970-e13dc51845b6`, Diya `d2d3584d-1b44-428e-aab1-30255d28d978`.
- **Latency on the real Cartesia call `ad57ba2c` (`latency_summary.py --run 20261023T212110`).**
  Caller wait 608-1,546ms, avg 974, p50 917 (12 turns); turn detection avg 356ms; reply after
  turn avg 572ms; Deepgram STT 588-658ms (avg 632, n=4); Groq TTFB 132-202ms (avg 153, n=5);
  Cartesia TTFB 73-86ms (avg 79, n=9), first audio 194-230ms (avg 210, n=4). Only some turns were
  logged per stage (interruptions cut the rest), so the per-stage n is small. Measured inside the
  server: the ngrok/Plivo/phone-network leg is not included.
- **Cost estimate for a call like `ad57ba2c` (2026-10-24), per minute:** Plivo $0.0048 (real CDR
  rate, bills whole minutes); Deepgram $0.0071-0.0105 (nova-3 multilingual streaming plus
  keyterms; third-party sources disagree on the base rate); Cartesia ~$0.017 on Startup ($49 /
  1.25M credits, ~1 credit/char, ~440 chars/min on this call); Groq ~$0.0016 (**estimated**,
  scaled from the 15 Oct token count; tokens are not logged per call). Total ~$0.028-0.034/min.
  Prices from third-party pages, not checked on the providers' own pricing pages.

- **Model and pronunciation experiments (2026-10-24), all live API, none on a call yet.** See the
  three CLEANROOM rows of that date: 120b-low vs 20b vs medium effort; the "into" rule (2/12 and
  4/12 multiplied correctly without it, 10/12 and 9/12 with it, 12/12 division phrasings still
  divided); Cartesia English mode clean for all voices, Hindi mode mangles "Kaho AI" for all, and
  inline IPA does not help. English-mode greeting samples of Neha, Arushi, Ishani, Swati, Kiara
  and Palak saved for the owner in the session scratchpad (`voices_en/`, temporary). 356 tests.

- **The one real call on gpt-oss-120b (`0d5723b4`, 215s, to Ayushi, 2026-10-24).** No 429s,
  no errors, no junk `capture_lead`, `end_call` only on "No. That's it.", no complaint about
  "Kaho AI" (greeting in English mode). Caller wait p50 992ms but avg 1,525ms / worst 3,713ms:
  four turns hit the ~3s turn-detection ceiling when the caller paused mid-sentence. Groq TTFB
  238ms avg (vs 153-179 on 20b). Cartesia TTFB 252ms vs 79-102ms earlier the same day; a direct
  probe straight after gave ~400ms in **both** English and Hindi mode, so the language setting is
  not the cause; Cartesia itself was slower, reason unknown. 120b's replies were long compound
  sentences and were cut off 11 times. The caller steered the default persona into a detailed
  sex-education explanation; it answered, since the default persona answers general questions.

**2026-11-22, Deepgram features (second session), verified against the live Deepgram and Groq APIs**
- Deepgram accepted the exact connection a call now makes: `nova-3`, `language=multi`, keyterms, `language_hint=hi&language_hint=en`,
  `tag`, `extra`. `extra` came back in each result's metadata (`{'agent_id', 'call_id'}`). The tag is not visible in the stream.
- Refused by Deepgram on purpose (controls, never sent by us): 1000 keyterms, `language_hint=klingon`, a 200-character tag.
  Accepted: the largest English list our budget allows (37 words, estimated 296 tokens), the largest Devanagari one (14, 284),
  19 words full of `&`, `=`, `#`, `%`, quotes, emoji, right-to-left and zero-width characters.
- Number confidence, 32 spoken numbers (Deepgram Aura voice, phone-line downsampling, added noise): all 18 wrong results had
  LOST digits and none had a misheard digit; the check at 0.65 flags 6 of 18 wrong and 2 of 14 right. A weak signal. Default 0.65
  is pinned by a test; change it only with a new measurement.
- Real `gpt-oss-20b`, 3 runs each: with the note it asked the caller to repeat 3/3 in English and 3/3 in Hindi; without, 0/3.
- Mutation checks: 19 safety rules broken on purpose, 18 caught by a test (1 deliberately equivalent). One survivor found and
  closed with a test (junk stored in an agent's settings).
- Attacks run: other organization, a viewer and a signed-out visitor changing an agent's words (all refused); keyterms that look
  like query syntax (stay one literal word each); 10 low-confidence turns in a row (all 10 flagged, no cap, see section 6).

**2026-11-22, third session: Calendly, security pass, screens (verified in a real browser and by attacks)**
- Browser (Claude in Chrome, signed in as the owner): the words box saves and persists; the top-right Publish control shows "Published", "You have
  unpublished changes" with "Review and publish"; publishing a throwaway agent worked end to end; the Tools tab lists "Check free times" and
  "Book a meeting"; the Meetings tab connected to a FAKE Calendly (the backend was briefly run in development mode against `tests/fakeCalendly.js`),
  listed its three meeting types (the paid one greyed out), and an agent given a meeting and both tools no longer had booking problems. Phone width
  checked by loading the pages in a 390px frame: no sideways scroll. All test agents, prompts and the fake connection were removed afterwards.
- Real Calendly was only looked at: the signed-in account ("Cipheras", Free plan, one meeting "30 Minute Meeting" on Google Meet). The token page is
  `calendly.com/integrations/api_webhooks` (the old "Profile menu, Developer" route and `/app/developer` no longer exist). No token was created.
- Attacks run for real: public tunnel probes (before and after the fix), forged and unsigned webhooks with and without the right secret, oversized
  bodies, path traversal, `/ws` with no, fake and hostile tokens, every backend route with no credentials (`tests/routeSweep.test.js`, permanent),
  hostile and huge input into the booking tools, rate limiting, cross-site writes, other-organization and viewer access, `npm audit`, `pip-audit`,
  a secret scan of tracked files. 29 safety rules broken on purpose across today's work: all caught except one equivalent change.

## 5. UNVERIFIED (assume nothing)

Never claim any of these works until a real call shows it.

**Added 2026-12-20, live**
- Storage folders and files named for the organization and the person: API tests only (1190 passed, as recorded when it was built).
- Motion Part 2 was browser-checked on the local Studio and admin only (reduced motion, 1,200 contacts). Admin saves and hold-to-confirm were not
  clicked through.

**Added 2026-12-14, live on the sites, not clicked through in a browser by Claude**
- Admin screens: What people do, plan and top-up approval on an organization's Requests tab, password setting, the Studio/Admin account tabs.
- Studio: the tour that points at menu items, the plan cards' highlight, "Billing and top-ups" opening Billing.
- Adding a real Plivo number with the new ownership check.

**New 2026-12-13, all of it live and none of it heard on a call**
- **The three voices** (meera, ritika, aman) have never spoken on a call; only the preview files were listened to. **A failover to the backup
  provider loses the chosen voice**: the backup speaks in its own.
- **The background sounds** have never been heard on a call, only as generated samples. They go into the recording too.
- **Backchanneling** is on on the Mac and off everywhere else, and has never run on a call: the agent's own sound reaches our speech recognition
  and the interruption rules, and nobody has measured what that does.
- **Hanging up on an answering machine** has never fired. Unlike Retell's, it does not hold the greeting back, so the agent has already spoken by
  the time a machine's words arrive; it only acts in the first 20 seconds.
- **The faster hang-up after goodbye** (quiet for 2s, 8s at most) has not been heard. Why the graceful end gets stuck at all is still unknown; this
  only makes the backstop act sooner.
- **PRONUNCIATIONS is empty**: nobody has said how "Kaho" should sound.
- **Masking is off on the live server** unless `MASKING=on` was set there, and nobody has checked that it was.

**Supabase (new 2026-11-03)**
- Leads-to-Supabase and recordings-to-Supabase have never run on a real phone call, only directly
  (a script calling `studio_link.report_lead`/`recording_upload.upload_recording`) and through the
  Node test suite's `supertest` client. The actual path from a live caller, `capture_lead` firing
  mid-call, or `CallRecorder.close()` firing when a real Plivo stream ends, has not been
  exercised end to end.
- Upload latency and reliability on a real call's recording (minutes long, not a 1-second clip)
  are unmeasured; the background task's behavior if the phone server restarts or is killed
  mid-upload is unhandled and untested (the local WAV survives either way; the Storage copy
  wouldn't exist yet).
- Whether the Opus encode step adds caller-visible delay to anything is moot since it's off the
  call path by construction, but it has not been watched on a call long enough to know how long
  `ffmpeg` takes on a real multi-minute recording, or whether `FFMPEG_TIMEOUT_SECS` (60s) is enough.
- Supabase's free-tier limits (DB size, Storage size, bandwidth) have not been checked against
  what real call volume would consume; the handoff's own earlier math (section 6, item 3) was a
  rough estimate, not re-verified against this specific project's tier.

**Rate limiting and Groq logging**
- `/ws` rate limiting has only been driven through FastAPI's `TestClient`, never a real
  websocket client over the network or a real Plivo connection. The close code (1013) and
  the rejection log have not been seen outside a test. TestClient also could not hold two
  genuinely concurrent `/ws` connections open from one process (see section 7), so the
  global-cap test fills the slot directly through `ws_limiter()` rather than a second real
  connection, the limiter's own accounting is unit-tested instead (`test_rate_limit.py`).
- Groq usage logging has been seen live for exactly one call site (`check_providers.py`); the
  other four (the live per-turn LLM call and its fallback, the post-call summary, the startup
  warm-up) are wired the same way but not yet each individually confirmed against a real call.

**CI**
- **CI gate closed 2026-10-05: #31 is green on `cb7771b`.** `c11d7c2` fixed the flaky
  recording test. The #29 hang is still unexplained: it never reproduced locally (23 container
  runs total at 2 and 0.7 CPUs across two sessions) and hasn't recurred on GitHub either. With
  `c11d7c2`, a repeat would dump every thread's stack after 120s on one test and the job would
  stop at 15 minutes, so a future hang is now bounded and diagnosable instead of silent.
- Recordings line the two sides up only to about 0.1s: Pipecat's resampler hands audio over
  in bursts and the sides are matched at those. The last ~0.1s of each side stays in the
  resampler and is never written.

**The real-call path (mostly closed 2026-10-15/16, see section 1)**
- Real inbound and outbound calls both work, so the items that used to sit here are gone.
  What is still unproven on a real call: **concurrency** (two calls at once has never
  been tried; the owner asked for a parallel test and it was deferred until the Groq tier
  is fixed, since both calls would otherwise sit in 429s), `transfer_to_human` against
  real Plivo, and `call_webhook`.
- **Hindi end to end has not happened on a real call.** The *voice* is proven (Smallest
  speaks Devanagari and Hinglish) and the model mirrors the caller's language in an
  isolated test, it answered "नमस्ते, आप कौन हैं?" with "नमस्ते, मैं आयुषी हूँ, काहो एआई से कॉल
  कर रही हूँ।", with correct feminine grammar. But every real call so far has been in
  English, and nothing *enforces* the reply language: `FollowCallerLanguage` retunes the
  TTS only, and the code comment says "the LLM follows the caller on its own". Hinglish is
  where models drift back to English mid-reply.
- `ring_timeout` and `time_limit` were accepted by real Make Call requests, but their
  effect has not been observed (no call was left to ring out or hit the Plivo backstop).
- Voicemail / answering-machine detection is not implemented: a call that reaches
  voicemail will be talked to.
- The `sales` persona is a generic template that states no business facts; edit it with
  the real business before anyone is dialled.

**New on 2026-09-29 (all simulated or unit-tested only)**
- Plivo's call-transfer API request (`legs=aleg`, `aleg_url`, `aleg_method`) is from memory;
  whether Plivo then plays `<Speak>` and dials the number is unseen. A transfer also ends our
  websocket; the disconnect handler then cancels the pipeline (not exercised for this case).
- The interruption filter has never been felt on a real call.
- Call recordings have not been listened to by a person (checked by levels and timings) and
  have not run on a real Plivo call. Neither has the recording notice been heard on one.
- **Words at the edge of a split turn can be lost.** When STT splits one sentence into two
  turns ("Hi there." / "...can you help me with today?"), a word in the gap went missing in 3
  of 8 simulated calls: "today?" once before the notice existed, "What" twice after. Not
  caused by the notice's mute (released seconds earlier). Not investigated.
- Hindi/Hinglish quality, Smallest AI, and everything in the real-call path are unchanged from
  above.

**Provider failure**
- **Plivo `<Speak>` after a stream that ends without a hang-up.** When every TTS is dead
  the line is deliberately left open on the assumption that Plivo continues to the next
  XML element after `<Stream keepCallAlive="true">` and reads the apology. If it does
  not, the call just ends (still not indefinite silence).
- There is **no backup STT**: a dead STT ends the call with an apology.
- A settings update (language retune) reaches only the active TTS; after a failover
  `FollowCallerLanguage.retune()` resends the current language, but this has only been
  checked in code, not with a real Hindi call.
- A provider that hangs without raising is covered by the response deadline's unit tests
  only, not by a live hang.
- The summary retry's 429 path is proven with an injected clock, not yet seen against a
  real 429 after the change (the 401 path was seen live).

**Cartesia (new 2026-10-24)**
- One real phone call only (`ad57ba2c`), never on the local mic, never two calls at once.
  Interruption and Hindi were seen working on that call; the language retune itself
  (`FollowCallerLanguage`) was not checked in the logs.
- What the caller hears when Cartesia returns an error mid-call (for example the concurrency
  limit) is reasoned, not run: Pipecat's service pushes an error but its socket stays open, so
  `CallHealth` may not see it as dead and fail over. See the pen-test findings in section 6.
- Number and Aadhaar-style digit reading in Hindi not checked by ear.

**Other**
- Smallest AI TTS has never run against the live API (no key when written);
  `check_smallest` in `check_providers.py` is likewise untested live.
- Real-call behaviour of `capture_lead`: one live run stopped after the read-back,
  probably because a second utterance interrupted the in-flight tool call (Pipecat
  cancels function calls on interruption by default).

**2026-11-22, Deepgram features (second session)**
- Whether keyterms help Hindi words inside `language=multi` (Deepgram does not say; accepted, not measured for benefit).
- The number check on real callers and on Hindi audio: the 32-number test was an English synthetic voice with simulated noise.
- Deepgram's usage reports were never opened, so the organization tag has not been seen there.
- Deepgram's `numerals` does not work for Hindi even inside `multi` (their docs); Hindi numbers arrive as words and the number
  check only covers a run of three or more spoken digit words. Not tried on a real Hindi call.
- Nothing here has run on a real phone call: the backend and phone server were not restarted, and the agent's new keyterms box
  was never clicked in a browser (the helper, form wiring and build are tested, the page itself was not looked at).

**2026-11-22, third session**
- Calendly against the REAL Calendly: never run (no token). The fake follows Calendly's docs, but the real replies (the exact error for a taken slot,
  whether the host also gets an e-mail, the Google Meet booking) are unseen. First real step: owner connects the token, then a read-only check, then ONE
  test booking with the owner's own e-mail (it sends real e-mails; the Free plan allows 5 bookings a day).
- E-mail taken by voice, especially in Hindi, is tested only as typed or as English spoken forms.
- `redact_usage` is sent and accepted by Deepgram; that it is honored is from the docs, not seen in a usage record.
- The new phone-server code (inbound-call registration, silence settings, keyterms, number check, bind address) was restarted but no real call has been
  made on it. Silence follow-up is now ON for Studio calls by default (10s, twice, then a goodbye and hang-up).

## 6. Open work, in the owner's order

**DONE and live 2026-12-20: micro-interactions Part 2.** Drag lift was skipped. What is left is the hand testing listed in the newest header.
The original request is kept below for reference.

Asked 2026-12-20: micro-interactions Part 2 (10 effects, Studio and admin).
Reusable components on top of `frontend/src/components/motion/`, reusing its timing and spring tokens; do not duplicate Part 1.

The effects and where the owner wants them:
1. Dark mode wipe: clip-path circle from the toggle (View Transitions API, fallback cross-fade). If there were no dark mode: do not build it, skip.
2. Number odometer: Overview stats, credits, minutes used, call counts, Usage totals, bulk progress. Indian/lakh grouping where already used,
   tabular numerals.
3. Text decode: very sparingly (Kaho Builder finishing a tool or prompt, one or two empty-state or success headings). Never transcripts, names,
   numbers or anything read quickly.
4. Drag lift: wherever order can be changed (knowledge documents, agent tool order, prompt versions, bulk queue), with keyboard reordering.
5. Avatar fan-out on hover or tap: team members, agents on a campaign, contact tags or owners.
6. Toast stack replacing current toasts: depth, expand on hover, swipe or click to dismiss, pause on hover; errors stay until dismissed and are
   announced to screen readers.
7. Swipe actions (archive, delete) on Contacts, Calls and Tasks in the narrow layout, touch and trackpad only; desktop keeps buttons/menu.
   Delete: hold-to-confirm only for high-cost actions, otherwise Undo.
8. Checkmark draw with ring: save success, agent publish, number verified, test call passed, campaign created.
9. Carousel depth (centre large, sides back and blurred): voice picker, agent templates, similar pick-one screens. Arrows and swipe.
10. Delete collapse with Undo toast: contacts, tasks, tools, knowledge docs, API keys, invites.

Hard rules:
- Reduced motion everywhere (instant or simple fade), and close the existing gaps (pop-ups, sidebar pill, page fade).
- Animate only transform and opacity (clip-path for the wipe). 1,000+ contact lists stay fast: no per-row animation on first load; virtualised
  lists must work with drag and collapse.
- Keyboard and screen-reader usable; focus never lost after delete, drop or dismiss.
- Under 300ms for most things, one spring style. If an effect slows an all-day task (calls list, live call screen), skip it there and say so.
  Nothing on the live call screen may hide or delay transcript text or the end-call control.
- Marketing site: do not touch (hash-locked, never links to app. or admin.).
- Tests for logic (reorder result, odometer formatting, toast queue, undo). No `assert.equal` on DOM elements (`assert.ok(a === b)`);
  `NODE_OPTIONS=--max-old-space-size=2048`.
- Commits on `dev` as Aditya Nair only, no co-author. No push, merge to `main` or deploy without approval.

Order of work: report which of the 10, the exact screens, what to skip and why, any new dependency (none preferred beyond the approved jsdom and
`@testing-library/react`). Then small steps, shared components first; after each, run the Studio and admin suites and report pass counts and peak
memory.

Checked in the code on 2026-12-20, for that plan (text searches, not a full read):
- **Dark mode exists** (default `:root`, light is `data-theme="light"`), with a toggle in Studio and admin: effect 1 applies.
- **No place where order can be changed** was found (the only drop target is the Bulk file upload): effect 4 has nothing to attach to unless
  reordering is built first. Ask.
- **No virtualised list** was found.
- Toasts are one at a time (`ToastProvider` in `ui.jsx`; errors currently vanish after 12s).
- `styles.css` has a global rule stopping CSS animation under reduced motion, so find where the named gaps really are before fixing.
- Part 1 components are not used on any page. Admin's `npm test` runs `.test.js` only and has no DOM test setup.

**From 2026-12-14 (before the older list below):**
1. Confirm the server updated; then check the admin screens and add one real number.
2. Admin accounts: create the other two; on live, the server's `ADMIN_EMAILS` must include them.
3. Owner to decide on a separate Supabase project for local testing (local uses no Supabase; do not point it at the live one).
4. Admin hardening, not built: a second sign-in step, a record of what admins read, and limits on one admin resetting another.
5. Custom plans are not started by Approve (set terms on the organization page); a mid-month plan change adds no minutes.

**Newest, from 2026-12-13 (do these first):**
1. **Make one real call** and listen: the published voice, the background sound, backchanneling, and whether the call now ends on its own after
   "goodbye". Then compare `scripts/latency_summary.py` with the numbers in section 1.
2. **The owner's agent is on the wrong prompt.** Published version 8 of `ag_78c60bb4ce72` is a policy-support prompt that calls `check_policy`, a
   tool it does not have. Either delete that line or build the tool. Until then every call on it fails the same way.
3. **Ask the owner how "Kaho" should sound**, then set `PRONUNCIATIONS` (and consider a Plivo pronunciation dictionary, still never created).
4. **Decide on masking live** (`MASKING=on` on the server) and on the first-add check for a shared Plivo number (HIGH, reported, not fixed).
5. Consider AssemblyAI as the default speech to text, with Deepgram as the backup: there is no second speech provider on a call at all today, so
   if AssemblyAI dies mid-call the caller hears nothing.

**Ready for when the owner has Plivo (the owner is doing the Plivo setup themselves; give
Claude the auth id/token, number and tunnel and item 1 starts).** Also needed for the new
tools: `TRANSFER_NUMBER` (a human's number) and, for webhooks, `TOOL_WEBHOOK_URL`.

**Gaps against the owner's original 15-item build plan (audit 2026-09-29), not built:**
- Bedrock/Claude Haiku 4.5 is not the LLM (Groq `openai/gpt-oss-20b` is, pinned); `BEDROCK`
  is stubbed.
- Prompt caching (not applicable to the current Groq path; unmeasured).
- Per-agent language setting in a config file, and 5 sample conversations per language with a
  pronunciation check: needs a person's ear. Sarvam is ruled out; the Hindi voice is to be
  Smallest, which has not run live.
- Audio recording: built 2026-10-02, unmasked, deleted after `RECORDING_RETENTION_DAYS` (60),
  by the owner's decision. The owner is taking the deeper DPDP / Aadhaar Data Vault question to
  a CA; it does not block development.
- A real local database: tools write JSON-lines files.
- Backup STT.
- The 20 inbound + 20 outbound test calls, the top-5 fix pass, and Mumbai (ap-south-1)
  hosting: need real calls and a deployment.
- Connection reuse across calls.


**Done and pushed (2026-09-28 to 2026-09-29):** Smallest AI TTS, Plivo inbound, masked
transcripts, summary (+ 429 retry and failure marker), tool framework, `capture_lead`,
provider-failure handling, HANDOFF.md, CI fixed, hard max call duration, `scripts/call.py`,
`sales` persona; then LLM fallback to gpt-oss-20b, the interruption filter,
`transfer_to_human`, `call_webhook`, the slow-reply filler, server warm-up and region
warning, `scripts/talk.py`. **Done 2026-10-02, pushed; CI confirmed green 2026-10-05
(run #31 on `cb7771b`):** call recording, 60-day retention, the recording notice, the
hung-LLM fix, the recording-test flakiness fix. **Done 2026-10-05, pushed; CI confirmed
green the same day (run #32 on `bfc5b0c`):** the `end_call` deadlock closed (`dc9f891`),
the LLM request's own timeout (`02b03d2`). **Done 2026-10-12, pushed; CI confirmed green
the same day (run #34 on `eeef867`):** LLM pinned to `openai/gpt-oss-20b` only
(`f36d5ae`), `end_call` no longer fires on a question (`c0172d4`), every Groq call logged
to `logs/groq_usage.log` (`05f42d5`), and `/ws` rate limiting as a safety net ahead of the
signature validation below (`eeef867`). Remaining:

1. ~~**Upgrade the Groq plan.**~~ **Done 2026-10-24**: Developer plan, 250K TPM, confirmed
   from the live headers. Next is a real call on it to see the 429s and fillers gone. The note
   from before: the account was on the free tier: the live headers say `x-ratelimit-limit-tokens: 8000`, where Developer is
   250K TPM. One 163s call sent 25,265 prompt tokens over 15 completions (~9,300/min), so
   exceeding the cap is structural, not bad luck. It is the cause of every 429, every
   audible "One moment" filler, and all six qwen fallbacks on `93d0957f`. It costs almost
   nothing to fix, Groq was about **$0.002 of a ~$0.04 call**, and nothing else moves
   the caller's experience as much. **Verify from the headers, not the billing page**: the
   2026-10-12 note recording the owner saying the plan was upgraded was wrong.
2. **`capture_lead` saves junk (seen again, worse, on `ad57ba2c`: item 14).** On `93d0957f` it wrote `{"name": "?", "reason": "?"}`
   to `leads/`, called with placeholder arguments while the model was mid-stall and being
   interrupted. Same family as the two `end_call` bugs: a tool fired without real intent.
   The persona already says to read the details back and only save after a yes, so the
   fix probably belongs in code (refuse obviously empty values at the wrapper) rather
   than in another sentence of prompt. Not started.
3. ~~**Where call data is stored.**~~ **Mostly done 2026-11-03.** Local files
   (`logs/calls/`, `recordings/`, `leads/`) are all still written exactly as before and remain the
   primary record; Supabase (Postgres, `ap-south-1` Mumbai, resolving the region/DPDP question) is
   now a mirror. Masked transcripts/summaries were already flowing into Postgres from an earlier
   session (`call_events`/`calls`, via `CallTranscript`'s own sink, masking was never at risk of
   being bypassed, since the sink only ever sees what `write()` already masked); leads now flow the
   same way (migration 007). Recordings upload to Supabase Storage **unmasked, as-is, the owner's
   explicit decision (2026-11-03)**, Opus-encoded to control cost, after `call_end`, never on the
   call path, exactly as this item originally specified. **Still open:** `RECORDING_RETENTION_DAYS`
   only deletes the local copy, not the Supabase one (section 4/5 above); Supabase's network
   restrictions are still "open to all IPs" (should be locked down before real traffic); the
   `sb_secret_...` key pasted into the session chat should be rotated.
4. **STT fragmentation, which is also the biggest remaining latency cost.** Deepgram
   splits one sentence into several turns ("Okay. So" / "what do you do?"), which costs
   three ways: extra LLM completions (token burn, hence the 429s), partial sentences
   reaching the model, and spurious tool calls. `endpointing` and `utterance_end_ms` are
   both supported by `DeepgramSTTService.Settings` and **neither is set today**; those
   plus `VAD_STOP_SECS` and the smart-turn classifier are the knobs. Turn detection is
   the dominant share of the caller's wait (avg 1.377s, worst 3.05s on the last call).
   Tune against `caller_wait` and the INCOMPLETE/COMPLETE ratio, not vibes.
   Noise suppression is a *separate* and smaller question: Pipecat ships `rnnoise_filter`
   (free), `koala_filter`, `krisp_viva_filter` and `aic_filter`, and none is wired
   (`audio_in_filter` is unused). Expect little from it on a phone call, since Plivo
   delivers 8kHz mu-law and no filter restores what the codec discarded; it is worth more
   on the local mic path.
5. **Barge-in lag is 486ms, not the <300ms the owner asked for** (`231, 235, 279, 799,
   887 ms` on `93d0957f`). The owner chose to keep the words-only filter
   (`INTERRUPT_FILTER=true`) rather than revert to raw VAD, accepting that coughs and
   backchannel must not interrupt. So the floor is STT latency; tune `INTERRUPT_MIN_WORDS`
   and look for buffer-flush lag above that floor rather than expecting <300ms.
6. Plivo V3 webhook signature validation (replaces the shared-secret token as the main
   guard; do it against a real request). `/ws` now also has a per-IP and a global-concurrent
   rate limit (2026-10-12) as a safety net ahead of this, not a replacement for it.
7. Concurrency (the owner's parallel-call test is still owed), and deploying to `ap-south-1` before real traffic (see CLAUDE.md).
8. Full regression across English/Hindi, inbound/outbound. Telephony now works, so this
   is no longer blocked, what it needs is the Groq tier (item 1) so results mean something.
9. Still owed to the "done" standard: a proper latency benchmark for the phone path (only
   smoke timings and the small backup-TTS comparison exist), and a PII test suite that
   covers every store of call content (transcript, summary, leads, failure markers) as
   one suite instead of individually.
10. Optional hardening: a backup STT provider; voicemail detection for outbound calls; a
   live test of a provider that hangs rather than errors.
11. The owner's "CLAUDE.md §4" and "what done looks like" checklist are still not in the
   repo (see section 0). Ask for them and add them.
12. **Cartesia is the default (decided 2026-10-24); what it still needs.** A paid plan before
   real traffic: the free plan allows 2 concurrent connections and ~10-20K characters a month
   (~25-45 minutes of calls like `ad57ba2c`). Consider `TTS_FALLBACK_PROVIDER=smallest` (its key
   is set), but see item 13: a Cartesia error may not trigger failover. Log Groq token counts per
   call so cost stops being an estimate.
13. **Pen-test findings on the Cartesia change, reported not fixed (2026-10-24).** Owner decides:
   - Concurrency limit of 2 on the free plan (run live): a 3rd parallel call gets no Cartesia audio.
   - An error reply mid-call may not trigger failover (reasoned): the socket stays open, so the
     caller could hear silence until `RESPONSE_DEADLINE_SECS` (10s) ends it.
   - `check_cartesia` reads the error from an `error` field, but Cartesia's real replies carry it
     in `message` (run live); the check still fails correctly but prints the whole reply, and the
     unit test's fake uses the wrong shape.
   - Caller-facing text, including read-back details, goes to another US provider (reasoned);
     part of the DPDP question already with the owner's CA.
   - The Cartesia key was pasted into the chat (it is in the session transcript). Rotate it if
     that matters.
   - Pre-existing, found this session: `.env.example` holds real keys in the working tree.
15. **Bugs on the calls to Ayushi (`4f6452c9`, `188ae535`), reported not fixed (2026-10-24).**
   - `end_call` hung up on a caller who wanted to keep talking, twice: on "Sorry to interrupt
     you." (with junk args `{"": ""}`) and on "1 more time." Highest priority.
   - `capture_lead` saved junk on both calls (`name: "?"`, and the agent's own name 4s in).
   - The agent looped "Please share your name and what you'd like us to note" three times and
     promised to "fix" the name, which it cannot do.
   - "Kaho AI" mispronounced; cause found and partly fixed (see the header and CLEANROOM).
   - Still open after the fix: the name inside Hindi sentences.
17. **Pen-test of the Google voice, reported not fixed (2026-10-24).**
   - Run live: a rejected request (bad key; the same would happen past a quota) produces no audio
     and the service still reports itself usable, so the switch to the Smallest backup likely
     does not happen; the caller hears silence until the 10s response deadline. Same as Cartesia.
   - The API key was created unrestricted and was pasted into chat. Restrict it to the
     Text-to-Speech API in the Google console; anyone holding it can bill the project.
   - Past 1M characters a month Google bills silently at $30/M: no budget alert or quota cap is
     set, and the agent does not count characters.
   - Adds the gRPC/google-cloud stack to `requirements.txt` (`pipecat-ai[...,google]`); CI has
     not run with it yet.
   - Not heard by a person: English "Kaho" transcribes as "Caho" on most voices (likely the same
     sound); Hindi as "कहो".
16. **From the 120b call `0d5723b4`, reported not fixed (2026-10-24).** Replies too long (cut off
   11 times): cap length in code, not only in `VOICE_RULES`. ~3s waits when the caller pauses
   mid-sentence (4 of 14 turns): the turn-detection ceiling, part of item 4. The default persona
   has no topic boundary. Cartesia latency swung from ~80ms to ~400ms within hours; re-measure.
14. **Bugs seen on the real Cartesia call `ad57ba2c`, reported not fixed (2026-10-24).**
   - `capture_lead` fired 3s in, before the caller spoke, saving `name: "Aayushi"` (the agent's
     own name), `reason: "Introduction"`; later saved `name: "?"` again. Both in
     `leads/2026-10-23.jsonl`. Item 2, now worse.
   - STT heard "Kaho AI" as "Cairo AI" in a Hindi sentence; the agent said it had no information
     on it. `DEEPGRAM_KEYTERMS` did not help there; the persona also says nothing about Kaho AI.
   - A Hindi question got an English reply (nothing enforces the reply language).
   - One reply said the same sentence twice ("मेरा नाम आयुशी है…").
   - The filler "One moment." played while the caller was still talking: the 3s timer kept
     running from a turn the caller then continued (log 02:52:11-14). It is also English-only.
   - STT split one Hindi sentence into 3 turns (item 4).
   - "Aচ্ছা" came back partly in Bengali script, so the summary lists Bengali as a language.

**2026-11-22, Deepgram features: findings reported, not fixed (owner decides)**
- No cap on "please repeat that": a noisy line makes every turn with a doubted number carry the note, so the agent can ask each turn
  until the call ends. Medium.
- `redact_usage` is not set: Deepgram's usage records keep the keyterms; a customer who types patient or doctor names has them
  stored there. Medium.
- Deepgram now receives opaque ids (organization, agent, call). No names. Low.
- **Pre-existing bug found on the way:** `studio_link._clean_config` builds a fixed shape and drops `silence` and `voicemail`, so an
  agent's silence follow-up settings (seconds, times, own words, hang up) never reach a live Studio call; calls use the defaults.
  `voicemail` is read by the backend when it dials, so only its absence in the config is confirmed. Fixing it changes live behaviour.
- Scope for improvement: a digit-count check (a dropped digit has no score, and dropped digits were every wrong number measured);
  cap the repeat requests to one or two per number; set `redact_usage`; measure on real calls and on Hindi; decide on
  `mip_opt_out` (the owner was unsure; it tells Deepgram not to train on the calls, relevant to the DPDP question).

**2026-11-22, third session: decisions for the owner**
- Fixed this session (owner asked for fixes): meetings per call (2) and per e-mail per day (3); repeat-request cap (3 a call); `redact_usage`; length
  limits; rate limits on the Calendly routes; Calendly account details only for admins; sign-up no longer advertised once both admins exist; meeting
  names made safe for the model; phone server bound to 127.0.0.1; the tunnel serves built files, not the dev server.
- Open: `REQUIRE_AGENT_TEST` makes publishing two steps ("Review and publish", test, publish). Setting it to false gives one press, without the test.
- Open: the admin site (public, behind a sign-in, the setup code and an e-mail allowlist) is reachable from the whole internet through the tunnel. Its
  login is rate limited and locked out, but a real deployment should put it behind a VPN or an IP allowlist.
- Open: `GET /api/admin/auth/state` is public by design (the sign-in page needs it). Pillow 12.3.0 and opentelemetry-api 1.45.1 have advisories that cannot
  be fixed without bumping pipecat (accepted; see CLEANROOM.md). A cap on meetings per organization per day is not built (Calendly's own limits apply).
- Parked on purpose (owner): "Send calls to your system" and "API keys" are out of the Studio screens; the code is in `frontend/src/pages/parked.jsx`
  (nothing imports it) and the backend routes are untouched. Re-add by importing in `Settings.jsx` and adding the tab entry.
- Next when the owner is ready: Razorpay (preferred over GoKwik, which is for shop checkouts) for top-ups; invoices and GST; Mumbai hosting.

## 7. Gotchas that cost time

- **Other apps on this machine take our port.** PayTrace binds `127.0.0.1:8000` and the
  `backend/` Studio API `127.0.0.1:8020`; either wins over our `0.0.0.0` for `localhost`, so ngrok
  silently forwards to them and the Studio's pre-dial check gets a 404 ("server not started").
  We run on 8765. Check with `lsof -nP -iTCP:<port> -sTCP:LISTEN` after every restart.
- **The Studio's "WEBHOOK_SECRET does not match" error means any 403** from the pre-dial check,
  including a missing Plivo signature from a Studio running old code. Read the server log.
- **zsh treats a word starting with `=` as a command lookup**: `echo =====` fails. Quote it.
- **CI was red because of `pyaudio`.** The `local` extra needs PortAudio headers on
  Linux; CI now installs `portaudio19-dev`. It was red before this work too. It
  was not a Python-version or test problem.
- **Run ruff from the repo root**, as CLAUDE.md says. Running it from `apps/voice`
  changes isort's first-party detection and produces conflicting import-order
  fixes.
- aiohttp builds its SSL context at import, before `ensure_ca_bundle()`; the fix
  loads certifi into `aiohttp.connector._SSL_CONTEXT_VERIFIED` (private attr,
  guarded). Specific to the python.org macOS Python.
- Qwen's chat template rejects the `developer` role and needs a `user` turn; the
  greeting is sent as `user` and `PortableGroqLLMService` rewrites the rest.
- Plivo posts webhook parameters as a **form body**, not the query string.
- Deepgram ends a turn at every pause, so read-out numbers arrive fragmented;
  masking must work across turns.
- Groq returns 429 after repeated smoke runs on this account. Space them out. A stall can
  also show up only as a long LLM TTFB (11s on 2026-10-02) with no 429 in the log: the OpenAI
  client underneath retries quietly.
- `macOS sed` differs from GNU sed; use Python for scripted edits.
- The default persona said "you are not a business", which made the model refuse
  callbacks; the "Leaving details" section now overrides that explicitly.
- **Pipecat's worker `ProcessorUnusablePolicy` acts on the failed service even when
  a backup exists**, so leave it on CONTINUE and decide in `CallHealth`.
- An `ErrorFrame` can arrive a moment before its processor's `is_usable` flips;
  `CallHealth` re-checks 0.5s later for that reason.
- A `ServiceSwitcher` pushes its own error once every service behind it is dead;
  that frame's processor is the switcher, not a service.
- Frames queued on the worker enter at the start of the pipeline and wait behind the LLM's
  current request. Push from the LLM (`llm.push_frame`) anything that must get past a busy
  LLM; send an `InterruptionFrame` first when the request itself should be dropped.
- Pipecat waits for an EndFrame to cross the whole pipeline, with no time limit, before it
  acts on a cancel (`PipelineWorker._wait_for_pipeline_end`). Never end a call from failure
  handling with an EndFrame.
- Observers see a frame at every hop, and the output transport sends each "bot started/
  stopped speaking" in both directions: count downstream copies, once per frame id.
- The hung-LLM harness: a local TCP server that accepts and never answers, and a wrapper
  that sets `base_url` on `PortableGroqLLMService` before `server.main()`.
- Never store or log a provider error verbatim: it can embed request headers.
  Use `resilience.safe_reason`.
- The live failure harness: run the real server with one service given a bad key
  (`SARVAM_API_KEY=bad`, `DEEPGRAM_API_KEY=bad`, ...) and a simulated Plivo client
  sending 8kHz mu-law silence; look for `call_failed` in `logs/calls/<id>.jsonl`.
  Use the project's venv Python (the system one has no `websockets`).
- Placing a call is not idempotent: `call.py` never retries, and tells you to check
  the Plivo console after a timeout. Do not add a retry.
- A request can only lower `MAX_CALL_DURATION_SECS`; the server clamps. The test
  suite shrinks `duration_limit.FLOOR_SECS` to test the cutoff quickly.
- The real-handler cutoff tests run the client in a daemon thread with a timeout, so a
  broken cutoff fails in seconds instead of hanging pytest.
- A commit cannot cite its own hash, and `git commit --amend` changes it: do not put a
  commit's own hash in a file inside that commit (refer to it by message instead).
- Waiting in the browser tools: the `wait` action errors on a `chrome://newtab` tab; navigate
  to a real page first.
- Free ngrok hostnames change on restart: update `PUBLIC_HOST` and the Plivo
  Answer URL together.
- Never assert `==` on long sample lists: a failing pytest diff printed every sample and made
  one CI log 10MB. Compare lengths, onsets and loudness instead.
- Pipecat audio in tests: caller audio is a system frame and agent audio a data frame, so a
  busy machine interleaves them differently. Send the user/bot started/stopped speaking frames
  around each side's speech, as a real call does, or the recorder pads silence inside speech.
  Its resampler emits in ~0.1s bursts and resets after 0.2s idle (`clear_after_secs`).
- FastAPI's `TestClient` cannot cleanly hold two genuinely concurrent `/ws` connections open
  from one test process (tried it for the rate limiter's global-cap test; it hung). Fill the
  limiter's state directly through its own object instead of a second real connection when a
  test needs "already at capacity" as a starting condition.
- Local mic/speaker echo looks exactly like a pipeline bug: open speakers feeding back into
  the mic gets transcribed as the caller repeating the agent's own words, which then
  self-interrupts the agent (barge-in reacts to real words). Seen live 2026-10-11, fixed with
  headphones, no code involved. Check the transcript for a "user" turn that is literally the
  agent's last sentence before suspecting the pipeline.
- A single `git push` triggers GitHub Actions once for the whole push, not once per commit
  (`on: [push]`): pushing four commits together shows one CI run on the Actions page, named
  after the top commit, not four.
- **Dedupe frames on Pipecat's `frame.id`, never `id(frame)`.** The memory address is reused
  by CPython once a frame is collected, so a later frame can inherit a "already seen" id and
  be silently dropped. It passes in isolation and fails only under the full suite, where GC
  actually runs. `resilience.py` does it correctly; the `MetricsFrame` dedupe in
  `TurnTimingLogger` still uses `id(frame)` with an unbounded set (pre-existing, left alone).
- Pipecat's own metrics only start when a *service* is handed work, so they cannot see the
  VAD + smart-turn wait in front of it. Read `caller_wait` from `latency_summary.py` to judge
  a call; the stage sums understated the real wait by 2-5s on the first phone calls.
- `check_providers.py` must call `ensure_ca_bundle()`. Its Smallest check is the only one over
  a raw websocket, so it is the only one without certifi behind it, and it reports a dead
  provider on the python.org macOS build when the key is fine.
- Smallest's websocket returns audio **base64**-encoded, not hex.
- ElevenLabs free plan: Voice *Library* voices are rejected over the API (402), but the
  **premade** voice Sarah (`EXAVITQu4vr4xnSDxMaL`) works and speaks Hindi. The earlier note
  that every voice was blocked was wrong. A text-to-speech-scoped key cannot list voices or
  read quota (`missing_permissions`).
- **Do not trust a stated Groq plan.** Read `x-ratelimit-limit-tokens` off a live request:
  8000 means free tier, 250000 means Developer.
- Plivo's CDR (`GET /v1/Account/{id}/Call/`) gives the actual billed cost per call, which
  beats arguing with published rate cards (their India pages disagree with each other).
- A persona instruction that pins an exact phrase can swallow everything around it: telling
  the model to say "I am calling from Kaho AI" made it answer *every* identity question with
  only that line, name included. Give the facts and one example, not a script.
- Placing a call from the agent can be blocked by Claude Code's auto-mode classifier as a
  real-world transaction, and a one-off approval does not always carry. The owner running
  `! apps/voice/venv/bin/python scripts/call.py ...` in the session works; a scoped `Bash`
  permission rule for the dialler is the durable fix, and is the owner's call to add.

## 8. Commands

```bash
apps/voice/venv/bin/python apps/voice/main.py      # local mic/speaker
apps/voice/venv/bin/python apps/voice/server.py    # phone server (needs the Plivo env vars)
python scripts/check_providers.py                  # one real call per provider
cd frontend && npm test   # capped runner; same in admin/. Never bare `node --test`
python scripts/latency_summary.py
cd apps/voice && venv/bin/pytest -q
apps/voice/venv/bin/ruff check --config apps/voice/pyproject.toml .   # from the repo root
```

## 9. Session log (append newest last)

**2026-09-27 and earlier (from the owner's status, not re-derived).** Scaffold and
pipeline; provider checks; latency logging; qwen chosen; prompt trimmed; VAD
tuned; Sarvam wired in; qwen interrupt crash found and fixed and pushed.

**2026-09-28, session 1.**
- Confirmed the interrupt fix was already pushed. Added Smallest AI TTS (`8321073`).
- Built Plivo inbound telephony; refactored `main.py` into `build_worker()`;
  token-gated routes (`e8025e0`). Corrected my earlier wrong claim that Pipecat has
  no Plivo support (it ships `PlivoFrameSerializer`).
- Masked transcripts (`0f4ff0a`). A live test exposed the fragmented-number leak;
  fixed.
- Post-call summary (`eb80de9`); hit a Groq 429 in testing.
- Tool framework and `end_call` (`1fdbf3b`); found and fixed the aiohttp CA problem
  that would have left real calls open.
- `capture_lead` (`0ead791`); fixed `/answer` reading `From` from the wrong place.
- Owner reported CI red on three commits. Could not read the Actions log (private
  repo). Reproduced locally: clean installs on Python 3.11 and 3.13 both pass; in
  a Linux 3.11 container `pip install` fails building `pyaudio`, and `4c89535`
  fails the same way. With `portaudio19-dev` the whole workflow passes (68 tests).
  Fixed in `a4e68f4`. Ruled out: version mismatch, new dependencies, any bug in
  `capture_lead`, the tool framework or the masking.
- Owner set the standard in section 0 and asked for this file. Next: confirm CI
  green, then fix the two regressions in section 6.1, then the real Plivo call.

**2026-09-28, session 1 (continued).**
- CI: read the real failing log through the owner's Chrome (repo is private): the
  install step died building `pyaudio` (`portaudio.h: No such file`), exactly as
  diagnosed from the container. `a4e68f4` went green, so did `644a256`. Also
  confirmed from the run list that `4c89535` was already red, so CI was red before
  this work.
- Summary retry (`4961b56`): bounded retries, Retry-After, deadline, marker file.
- Provider failure (`1064e67`): `resilience.py`, backup TTS, apology-then-hang-up or
  leave-the-line-to-Plivo, error-rate check, response deadline, sanitised reasons.
  Live failure runs found and fixed a real bug (all-TTS-dead stayed silent for 37s)
  and two smaller ones (transcript flush crash on a held marker, marker `role`
  overwritten). The owner's "CLAUDE.md §4" and "what done looks like" checklist are
  still not in the repo; the standard in section 0 was used.
- Next: owner says whether to push, then the first real Plivo call.

**2026-09-28, session 1 (outbound).**
- Owner asked for `scripts/call.py`, a hard max call duration, tests proving the
  cutoff fires, no changes to STT/TTS/summary code, and CI confirmed green.
- `80fa24a`: `duration_limit.py`, outbound params on `/answer` and `/ws`, `personas.py`,
  `sales.md`. Found and fixed two defects while testing the cutoff (guard cancelled
  before its close step; Pipecat's hang-up hides failures). STT/TTS/summary code was
  not touched (`main.py` only gained persona plumbing and exposes `worker.transcript`).
- `c43c24a`: the dialler (`scripts/call.py`), its 42 tests, docs, `.env.example`.
  Verified: dry run and failure cases from the terminal; the real pipeline cut off a call
  at the 10s ceiling; the workflow's steps in a clean Linux 3.11 container (200 passed).
  Pushed both commits to get CI, which came back green (run #21).
- Not done, deliberately: nothing dialled (no Plivo number yet); no change to STT, TTS or
  summary code.
- Owner still owes: a Plivo number (`PLIVO_FROM_NUMBER`), the tunnel, and a real inbound
  and outbound call. Next session: review this file, then help run those calls and read
  the server output.

**2026-09-29.**
- Read the handoff, checked against git (clean, level with origin). The owner's pasted Groq
  switch did not match the repo (Groq/qwen was already the LLM; no CLAUDE.md section 3); asked,
  and the owner chose to A/B gpt-oss-20b. It was slower (0.57s vs 0.40s), so qwen stays.
- `af8e967`: LLM fallback to gpt-oss-20b on a qwen 429/5xx/connection error. CI #23 green.
- `6819dc2`: interruption filter (`interruptions.py`). Pipecat already did the cancelling; what
  was missing was telling noise and backchannel from a real interruption. CI #24 green.
- Audited the owner's 15-item plan against the repo and reported what is done, simulated and
  missing (see section 6).
- Then, with Plivo left to the owner: `transfer_to_human`, `call_webhook`, the slow-reply
  filler, server warm-up and region warning, `scripts/talk.py`; 254 tests, ruff clean. Not
  built, deliberately: language config (needs a listener), recording (consent), Bedrock.
- Next session: review this file, check CI on the newest commit, then the first real Plivo
  calls once the owner supplies the credentials.

**2026-10-01.**
- Confirmed CI green on `2c7418c` (run #25) by screenshot of the Actions page; no code changed
  since. Handoff refreshed only. Waiting on the owner for the Plivo credentials, the number, the
  tunnel host and a `TRANSFER_NUMBER`; then the first real inbound call, then outbound.

**2026-10-02.**
- Reviewed this file against git (clean, level with origin) and fixed its stale notes
  (`1cdd6a3`). Mapped the owner's 15-item plan to what is built, partial and missing.
- Owner's decisions: Sarvam is out; every call is recorded; at first with no announcement
  and no automatic deletion, then the same day a "This call may be recorded." notice (on by
  default) and 60-day retention. The DPDP / Aadhaar Data Vault question is with the owner's CA.
- `1a04ecb`: call recording. Measured that Pipecat's own chunked hand-over puts gaps into
  speech and drifts; wrote chunking that hands over only audio both sides cover.
- A live run showed the filler unheard during an 11s Groq stall. Reproduced a hung LLM live:
  45s of silence and the call never ended (filler, apology and EndFrame queued behind the
  request; Pipecat would not cancel past the EndFrame). Also found the speech observer
  counting every hop. Fixed in `0c74c53`; the same live run then heard the filler at 5s and
  15s and the apology at 22s, and the line closed at 28s.
- `e37a64e`: retention (checked on a real server start). `1d6c4d7`: the notice, live-verified
  including an early "Hello?" and a hung greeting after it.
- The owner's go-ahead arrived as pasted text; confirmed with one question before acting.
- Pushed the five commits for CI: red. One recording test failed on #27, #28 and #30; #29
  hung and was cancelled through Chrome. Reproduced the failure in a CI-like container (frame
  interleaving under load, not the chunking) and fixed the test in `c11d7c2`, verified locally
  only. The hang did not reproduce.
- Also noticed, not fixed: words lost at the edge of a split turn; `end_call` can still
  deadlock behind a hung LLM; the LLM request has no deadline of its own (section 5).
- Interrupted while looping the new test in the container; the owner asked to update this file
  and save. Nothing pushed after `1d6c4d7`. Next: push and confirm CI green, then the first
  Plivo calls once the credentials arrive.

**2026-10-05.**
- Reviewed this file against git: clean, local commits `c11d7c2` and `cb7771b` not yet
  pushed, matching what the file said. Ran the full local suite (299 passed) and ruff
  (clean) directly, and separately rebuilt the CI-like container from `HEAD` (Docker Desktop
  was not running; started it) and ran the exact CI steps (PortAudio install, `pip install`,
  ruff, pytest) there too: all green.
- Looped `tests/test_recording.py` in the container, 5 runs at `--cpus=2` and 5 at
  `--cpus=0.7` (10 total, the owner chose a smaller count over the original 15+15 plan):
  10/10 passed, no hang, continuing the previous session's interrupted attempt at this.
- Pushed `c11d7c2` and `cb7771b` to `origin/main` (owner said go ahead). Watched
  `github.com/ciphera125/KahoAi/actions` through the owner's Chrome: **CI #31 on `cb7771b`
  finished green in 1m24s.** The CI gate from the previous session is closed.
- Updated this file's state sections (2, 5, 6) and this log entry. The #29 hang from
  2026-10-02 never recurred, locally or on GitHub, and remains unexplained but now bounded
  (faulthandler dump + 15-minute job ceiling).
- Next: the first real Plivo calls (inbound then outbound), still waiting on the owner for
  credentials, a Plivo number, and a tunnel; see section 6, item 1.
- Committed the handoff update itself (`03c01b7`, local only).
- Asked to review the open work and fix what didn't need the owner. Items 1-2 (Plivo, Smallest)
  are blocked on credentials; picked the two reproducible defects in section 5 that were not:
  the `end_call` deadlock and the LLM request's missing deadline.
- Read Pipecat's source directly rather than guess: `_handle_function_call_result` in
  `llm_response_universal.py` runs the LLM again after any tool result unless
  `FunctionCallResultProperties(run_llm=False)` is set, confirming the deadlock's exact
  mechanism (a second, hangable request, not literally "Pipecat asks for a goodbye" as
  the old wording implied). `dc9f891`: tools can now be marked `ends_call=True`; `end_call`
  is. 3 new unit tests, mutation-checked.
- `02b03d2`: `PortableGroqLLMService.create_client()` sets its own request timeout
  (`LLM_REQUEST_TIMEOUT_SECS`, default 6s) and `max_retries=0`. Proved the client-level
  timeout actually fires (rather than trusting the OpenAI SDK's docs) with a real hung TCP
  server: a standalone script first (raised in 0.53s against a 0.5s timeout), then 4 pytest
  tests. One early version of the test hung in cleanup, not the fix, because Python 3.13's
  `Server.wait_closed()` waits for open connections too, which a server that never closes its
  one connection blocks forever; fixed by aborting every accepted connection before closing.
  Mutation-checked both fixes (reverting either makes its new test fail/hang instead of pass).
- Full suite (306 tests) and ruff clean; committed as two commits, neither pushed (the owner's
  go-ahead to push was for the CI-gate commits specifically, not standing permission).
- Next: ask the owner whether to push `dc9f891` and `02b03d2`; then still the first real Plivo
  calls once credentials arrive (section 6, item 1).

**2026-10-05, continued.**
- Owner said to push. Pushed `03c01b7`, `dc9f891`, `02b03d2` and this file's update
  (`bfc5b0c`) to `origin/main`. Watched the Actions page through the owner's Chrome: **CI #32
  on `bfc5b0c` is green, 1m24s**, same as #31. `origin/main` and local are level; nothing
  outstanding.
- Owner pasted the original 15-item build plan and asked whether it was all done. Answered
  item by item from this file, without re-deriving or re-testing anything already confirmed
  here: most engineering-only items are done and real-tested (masking, resilience, duration
  limits, tools, recording, post-call summary); the Bedrock-to-Groq LLM swap was named as the
  one deviation running through several items; the three real-call-dependent items (telephony,
  outbound dialling, Hindi pronunciation, the 20+20 shakeout) are the ones still open, same as
  section 6.
- Gave the owner the concrete Plivo setup steps (buy a number, create the XML application with
  an Answer URL pointing at `PUBLIC_HOST`, get the Auth ID/Token, run `ngrok http 8000`) and the
  exact env values to send back (`PLIVO_AUTH_ID`, `PLIVO_AUTH_TOKEN`, `PLIVO_FROM_NUMBER`,
  `WEBHOOK_SECRET`, the ngrok host, plus `TRANSFER_NUMBER` and optionally `TOOL_WEBHOOK_URL`).
  Nothing has arrived yet.
- Next: still waiting on the owner for the above; once they arrive, start section 6 item 1
  (the first real Plivo call, inbound then outbound).

**2026-10-12.**
- Reviewed this file against git (clean, level with origin at `531ae05`, the `bfc5b0c` gap
  from 2026-10-05 already closed). No code had changed since; still waiting on Plivo.
- Owner ran the pipeline locally themselves (`apps/voice/main.py`) and reported it "talking
  badly" with pauses. Read `logs/turns.jsonl` and the call transcript: latency was normal
  (STT/LLM/TTS all sub-second); the transcript showed "user" turns that were literally the
  agent's own last sentence, acoustic echo from open speakers into the mic, not a pipeline
  bug. Fixed with headphones, no code touched. Confirmed clean on the next run.
- That clean run's transcript showed the model calling `end_call` on "Are they recording you
  to think what I'm saying?", a live-found bug. `c0172d4` tightened `end_call`'s tool
  description: explicit ending signal only, the exact phrase named as a negative example,
  "ask, don't guess" for anything ambiguous.
- Owner said to pin the LLM to `openai/gpt-oss-20b` only, not Grok (clarified: meant Groq's
  own `gpt-oss-20b`, not xAI's Grok, which was never in this repo). `f36d5ae`: `GROQ_MODEL_ID`
  default changed, `qwen/qwen3.8-27b` removed from every live config and test fixture (two
  historical docstring mentions of why the role-rewrite exists were left alone, since they
  explain a real fix, not a config). `LLM_FALLBACK_MODEL_ID` now defaults to `off`, since
  there is no second approved model; the fallback mechanism itself is untouched.
- Checked whether the account's new Groq Developer plan needed any retry/backoff code
  changes: no, since neither `summary.py` nor the LLM fallback hardcodes a numeric rate
  limit, both only react to whatever `Retry-After`/status the provider actually sends.
- Owner worried about unexpected background Groq usage. Audited the whole codebase for
  cron/interval/scheduled jobs (none touch Groq) and every retry loop (already bounded, no
  cap needed). `05f42d5`: `groq_usage.py`, an append-only `logs/groq_usage.log` line per real
  Groq call, wired into all five call sites found. Verified live via `check_providers.py`.
- Owner asked for rate limiting on `/ws` as a safety net ahead of the still-open Plivo
  signature validation. `eeef867`: `rate_limit.py` (`ConnectionLimiter`), a per-IP-per-minute
  cap and a global concurrent cap, checked right after the `WEBHOOK_SECRET` check and before
  any pipeline work; `stream()` split into itself (the gate) and `_run_call()` (the pipeline)
  so this could be tested against the real FastAPI route without needing live provider keys.
  Flagged to the owner that the per-IP default is a weak signal for real traffic specifically,
  since Plivo's media connections share an IP pool; the global cap is the one that matters.
- 329 tests pass, ruff clean, all four groups mutation-checked (model-pin: existing suite
  still exercises the fallback-disabled path; groq logging and rate limiting: breaking each
  on purpose failed the relevant new tests).
- Committed as four separate commits by concern (`f36d5ae`, `c0172d4`, `05f42d5`, `eeef867`),
  each self-contained (new modules land in the same commit as their first import). Pushed;
  **CI #34 is green, 1m12s**, confirmed by screenshot, one run covers the whole push, not
  one per commit (see section 7). `origin/main` and local are level.
- Next: still waiting on the owner for Plivo credentials, a number, and a tunnel (section 6,
  item 1). Everything built this session is independent of that and does not block it.

**2026-10-15 / 2026-10-16. The first real phone calls.**
- Reviewed this file against git (clean, level with origin at `4e28b58`). Then the owner
  supplied Plivo: auth id/token, the number `+918065520552` (KYC done), and `ngrok`. Added a
  Telephony section to `.env`, generated `WEBHOOK_SECRET`, read the ngrok host from its local
  API, and confirmed the tunnel reached the server (a bare `/answer` correctly 403s).
- **First real call ever** (`7bdd07c8`, outbound, 92s). It worked, then ended wrongly: the
  model called `end_call` while its own reply said "Sure, go ahead". Root cause was not the
  duration limit or a crash, a Groq 429 stalled the turn, the caller repeated themselves,
  and the model treated that as a goodbye. Fixed in `1c8ccee`; a test now locks the wording.
  That work exposed a pre-existing test bug too (`fe4d08e`): the missing-config test was
  reading the real `.env` and had only passed while those lines were blank.
- Owner asked for the qwen fallback back on; `bed7be2`. Proven live the same day (6 events).
- Owner set `TTS_PROVIDER=smallest` with no key, which would have killed the next call at
  `build_tts` (`sys.exit(1)`); caught before dialling. The key took three attempts to land on
  disk. Then `check_providers.py` reported Smallest dead, a false failure, because it never
  called `ensure_ca_bundle()` (`291b5dc`). **Smallest then ran live for the first time**, and
  Hindi was verified with real Devanagari and Hinglish, not just romanised text.
- Built the turn-phase instrumentation the owner asked for before any tuning (`04f4c6f`), and
  it immediately changed the story: the 4-7s waits were **not** batching (streaming was
  already on, per-sentence), **not** ngrok or network distance (~0.1s unaccounted), but turn
  detection, every outlier an `INCOMPLETE` where the caller paused mid-sentence. Caller wait
  p50 was 1.34s on the second call, with 10 of 14 turns inside 1.1-1.7s.
- Measured the real cost from Plivo's CDR: **$0.01425** for a 163s call, ~$0.04 all in, of
  which Groq is ~5%. Then found the thing that matters most: the account is on Groq's **free**
  tier (8,000 TPM), not the Developer plan this file recorded on 2026-10-12. Token burn is
  ~9,300/min, so the 429s are structural. Item 1 in section 6.
- Owner heard the `meher` voice and chose it, and renamed the agent: **Aayushi, calling from
  Kaho AI** (`fa1c7fa`). Testing the persona against the live model first caught a regression
  (the pinned phrase swallowed the name) before it reached a call. Added `Aayushi` and
  `Kaho AI` to `DEEPGRAM_KEYTERMS`.
- Called the owner's co-founder (`f4743723`); the owner called it "great" and the new identity
  landed verbatim. Claude's own dial was blocked by the auto-mode classifier as a real-world
  transaction, twice, including after a one-off approval; the owner ran the dialler himself.
- Also found and **not** fixed: `capture_lead` saved `{"name": "?", "reason": "?"}` on
  `93d0957f` (section 6 item 2). Barge-in lag measured at 486ms average, not the <300ms the
  owner asked for; the owner chose to keep the words-only filter, which sets that floor.
- Owner asked about voice isolation for cleaner STT. Answered that fragmentation, not noise,
  is the real problem and that `endpointing`/`utterance_end_ms` are unset, section 6 item 4.
  Nothing tuned yet: it needs real calls to validate, and the Groq tier first.
- Owner asked for Supabase for recordings and transcripts. Scoped, not built: section 6 item 3.
- 336 tests pass, ruff clean. Six commits by concern, then this update. Pushed at the owner's
  request; CI not yet confirmed green on it, **check the Actions page** (section 2).
- Next: Groq tier (item 1), then the deferred parallel-call test, then `capture_lead`, then
  the fragmentation/endpointing tuning with real calls.

**2026-10-24.**
- Reviewed this file against `git log`/`git status`: level with origin at `6b3b150`. Found the
  working copy of `.env.example` holding real Deepgram, Groq and ElevenLabs keys (not committed,
  not in history) and told the owner; left the file untouched.
- Owner set two new rules, added to `CLAUDE.md` ("How we build"): test-first always; pen-test
  every change and report bugs plainly without fixing them.
- Owner moved Groq to the Developer plan; confirmed from the live headers (250K TPM). Item 1 closed.
- Owner asked for free Hindi-capable STT/TTS options; shortlisted (Cartesia, Azure, Google Chirp
  for TTS; Sarvam STT, Gnani, Speechmatics for STT). Owner supplied a Cartesia key.
- Built Cartesia as a `TTS_PROVIDER` and a `check_providers.py` check, test-first (19 tests, red
  then green, mutation-checked). Live check passes; benchmark 0.082s vs Smallest 0.178s to first
  audio. Pen-tested it live: found the 2-connection limit and the error-field mismatch, among
  others (section 6 item 13). Not fixed, per the new rule.
- Corrected stale lines in `CLAUDE.md` (no telephony, Smallest never live) and here (fallback
  `off`). 355 tests pass, ruff clean. Nothing committed.
- Next: owner picks a voice from the samples; a real call on the Groq Developer plan; then the
  parallel-call test (now limited by Cartesia's 2 if it is the voice), then `capture_lead`.

**2026-10-24 (continued).**
- Owner asked Claude to dial them on Cartesia Neha. The auto-mode classifier blocked Claude's
  first `ngrok` start; a follow-up command then **blanked `PUBLIC_HOST` in `.env`** (Claude's
  mistake: it wrote before checking the tunnel was up). On the owner's direct request the second
  start found an ngrok already serving `open-buckskin-wolverine.ngrok-free.dev` (PID 3285);
  `PUBLIC_HOST` now holds that. Server started with `TTS_PROVIDER=cartesia`; `call.py` dialled
  the owner's own number (`ad57ba2c`). Owner: "perfect".
- Read the transcript, summary, leads, recording, server log and Groq usage; latency and cost
  are in section 4, bugs in section 6 item 14 (not fixed, per the owner's rule).
- Owner decided: Cartesia Neha is the default voice, Groq Developer the permanent plan. `.env`
  now has `TTS_PROVIDER=cartesia`; `check_providers.py` passes for Deepgram, Cartesia, Groq.
  `CLAUDE.md` updated to match.
- The server and the ngrok tunnel may still be running from this session.
- Next: fix `capture_lead` (items 2 and 14) when the owner asks; paid Cartesia plan before
  traffic; the parallel-call test; the Deepgram endpointing tuning (STT is now the slowest stage).

**2026-10-24 (later still).**
- Called Ayushi twice (owner approved via `/permissions`; a third attempt failed first because
  the Mac's resolver could not look up the ngrok host for ~40s, then went through). A live
  tracker script (scratchpad `watch_call.py`) followed the second call's turns, tools and
  latencies as they happened. Findings in section 6 item 15.
- Owner asked for: another Cartesia voice, a professional "Kaho AI", gpt-oss-120b, no qwen.
  Measured before changing anything (CLEANROOM, three rows): the voice was not the cause, Hindi
  mode was; the wrong multiplication was the word "into", not model size. Changed `.env`
  (`GROQ_MODEL_ID=openai/gpt-oss-120b`, effort `low`, fallback `openai/gpt-oss-20b`,
  `CARTESIA_LANGUAGE=en`) and `VOICE_RULES` (test first: `tests/test_voice_rules.py`, red then
  green). Restarted the server; `check_providers.py` passes on 120b. Left the voice as Neha
  pending the owner's ear on the English-mode samples.
- Owner asked not to be asked for permission; Claude lists permissions used at the end instead
  (saved to Claude's memory).
- Next: a real call on 120b + English-mode greeting; then `end_call` and `capture_lead` fixes
  when the owner asks.

**2026-10-24 (end of session).**
- Called Ayushi on gpt-oss-120b (`0d5723b4`); findings in sections 4 and 6 item 16. Owner then
  switched back to `openai/gpt-oss-20b` (effort medium, fallback off) and will say when to use
  120b. Server restarted on 20b; `check_providers.py` passes.
- Committed by concern and pushed at the owner's request; `.env.example` deliberately left out
  (it holds real keys in the working tree). CI result not checked from here.

**2026-10-24 (after the push).**
- Owner found Cartesia's free credits gone (172 left). Counted: the four Cartesia calls used
  ~4.5-6K characters; Claude's own benchmarks and probes used ~13-15K, including a deliberate
  5,000-character stress test. Told the owner; agreed to estimate credit spend before tests.
- Owner supplied a Google Cloud API key for Chirp 3 HD. Measured first (CLEANROOM), then built
  `GoogleChirpTTSService` test-first: 11 tests (a real bug caught: two language changes in a row
  lost the first), 6 for `check_google`, mutations caught. Live through the class: en, hi, bn
  (kept hi), en, no errors. `TTS_PROVIDER=google`, `GOOGLE_TTS_VOICE=Aoede`,
  `GOOGLE_TTS_LANGUAGE=en`, `TTS_FALLBACK_PROVIDER=smallest`; `check_providers.py` passes for
  Deepgram, Google, Groq, Smallest. 373 tests. Server restarted on it. Not committed.
- Pen-test findings in section 6 item 17.
- Owner asked for the most natural Hindi Google voice and for latency and spend logging. Leda
  chosen by a Deepgram-confidence proxy (CLEANROOM). LLM tokens and TTS characters now land in
  `logs/turns.jsonl` and `latency_summary.py` prints them (3 tests, red first; 376 total). The
  live tracker shows them too. Groq's streamed usage reaching the log is **not yet seen on a real
  call**. Server restarted on Leda. Not committed.
- Two calls on Google (`e39b7374` Leda, `718d2f63` Despina). Owner: "the most robotic voice".
  Built a phone-quality comparison set (Google Chirp x4, Smallest meher, ElevenLabs Sarah,
  Cartesia Neha); Gemini TTS needs the "Agent Platform API" enabled and was not sampled.
- **New, worst bug, not fixed:** on `718d2f63` gpt-oss-20b called `capture_lead` instead of the
  greeting, with `phone: null`; Groq rejected the whole completion ("parameters for tool
  capture_lead did not match schema: /phone expected string, but got null"), so the greeting was
  lost and the caller heard ~14s of silence and "One moment". The same tool-at-greeting bug saved
  junk leads on every call today. Fix order proposed to the owner: `capture_lead` gating and an
  optional `phone`, then turn detection (3s waits on every short reply), then `end_call`.
- Owner switched back to Smallest `meher`; backup is now Google Despina. Server restarted;
  `check_providers.py` passes for Smallest and Google. Not committed.

**2026-10-24 (capture_lead and end_call fixes).**
- `capture_lead` (tests first, 5 mutations caught): refused before the caller has said anything,
  for placeholder values ("?", "unknown", "N/A", a phone with no digits), and for a name the
  caller never said (Devanagari speech lets a name through, since it cannot be matched).
  `phone` now allows null in the schema. Root cause found live: on 6 of 12 greeting requests
  gpt-oss-20b called `capture_lead` instead of greeting (the greeting arrives as a "user"
  message). `tool_choice: "none"` does not help (Groq: "Tool choice is none, but model called a
  tool", 4 of 10); sending the greeting request with **no tools** gave 15 of 15 clean greetings.
  So `build_worker` holds the tools back for the greeting and restores them after the first
  assistant turn (or the caller's first turn, if the greeting never finished).
- `end_call` (tests first, 3 mutations caught): the last wrong hang-up (`fc2a2387`) was STT,
  not the model: the caller said "अच्छा" and nova-3 multi wrote "That's all." (re-transcribed
  from the recording: `hi` hears "अच्छा"). Code now requires the caller's words since the agent
  last spoke to contain a goodbye ("bye", "अलविदा", "hang up", ...) or a short no right after
  the agent asked "anything else?". Otherwise the model is told to keep helping. "That's all"
  alone no longer ends a call. Tool description aligned.
- Samples for the owner: all 37 female Hindi voices on Smallest `lightning_v3.1_pro`
  (`smallest_hi/`), and 7 written forms of the brand name on `meher` (`brand/`). 399 tests.
  Server restarted. Not committed.
- Owner asked for a plan (not code) for a local prompt-per-number website; plan given, waiting
  for "go".

**2026-10-24 (Prompt Studio).**
- Owner said go. Built test-first (33 tests, 3 security mutations caught): `prompt_store.py`
  (JSON file `data/number_prompts.json`, gitignored; atomic writes; 8,000-char cap; a corrupt file
  reads as empty and is never overwritten), `admin.py` + `admin_page.html` (Inter, aubergine,
  silver, marigold), served on **127.0.0.1:8001**, separate from the ngrok-exposed phone server,
  refusing any request with a non-local Host, a forwarding header or another site's Origin.
  Prompts are keyed by our Plivo number (+918065520552, from `PLIVO_FROM_NUMBER`). The phone
  server reads the store at the start of every call (`server.persona_text_for_call`); a saved
  prompt wins over `--agent` and the default file; VOICE_RULES still lead; the store can never
  fail a call. 432 tests, ruff clean. Seen rendering in Chrome. **No call has used a saved prompt
  yet.** Not committed.
- Missing before clients: login, version history and undo, preview/test call before a prompt
  goes live, real storage, hosting with HTTPS and an audit log, per-client number ownership.

**2026-10-24 (Studio: sidebar, Call, Numbers).**
- Hover-expanding icon sidebar; three sections. **Call**: dial any number from one of our
  numbers through `scripts/call.py`'s own `preflight` and `dial` (loaded as a module, so the
  never-retry rule holds), consent checkbox required. **Numbers**: `numbers_store.py`
  (`data/numbers.json`), providers Plivo, Exotel, Twilio, SIP trunk with their credential fields;
  our Plivo number seeded from .env without copying its token; a token saved there wins over .env
  and the phone server now uses it for hang-ups (`server.plivo_auth`); secrets are masked in every
  API response; Exotel/Twilio/SIP save but show "not connected" and cannot place calls (no
  telephony for them yet). Row menu: Edit, Set as default, Call from this number, Edit prompt,
  Delete; "Add new number" dropdown top right opens a per-provider form.
- Found and fixed while building: the test suite wrote an empty `data/numbers.json` over the real
  one (server tests drive the call path); `tests/conftest.py` now points every test at temp files,
  and seeding no longer saves an empty list. 457 tests, ruff clean, checked in Chrome. **No call
  has been placed from the page yet.** Not committed.

**2026-10-24 (Studio: Contacts, live transcript, alignment).**
- **Contacts** (`contacts_store.py`, `data/contacts.json`): list with select-all and bulk delete,
  search, per-row call button and ⋯ menu; a phone-book drawer per contact (numbers with tags,
  call button and ⋯ edit/delete; shared tags create/edit/delete with a colour palette). Every
  call button opens a "Call from" pop-up (active numbers only) with a required consent box.
- **Live transcript** on the Call page, WhatsApp-style (agent left, caller right). The phone
  server writes live captions into the call's transcript (`LiveCaptions` observer:
  `TTSTextFrame` = agent words as spoken, `InterimTranscriptionFrame` = caller words as heard),
  through `CallTranscript.live`, which blanks every digit; the final masked turn replaces each
  caption. The Studio streams the transcript file as server-sent events
  (`/api/calls/{id}/stream`, id validated against path traversal); tool lines go out as the tool
  name only, never their arguments. Plivo's request id is the transcript's file name.
- Alignment pass: one spacing scale, one header layout, fixed column grids; all "local / this
  Mac" wording removed (the local-only protection itself is unchanged).
- Tests first: 23 new (480 total), mutation-checked (digit blanking, caption dedupe, tool-detail
  hiding, call-id validation). Verified in Chrome with a scripted transcript (live captions,
  `••` replaced by the final text, states Ringing/Live/Ended) and demo contacts (drawer, tags,
  call pop-up, consent refusal), all demo data removed after. **Live captions have not been
  seen on a real call yet.** Not committed.

**2026-10-24 (Studio: versions, call history, calmer icons).**
- **Prompt versions:** every save is kept (newest first, capped at 50); restore makes it current
  (and a new version); delete removes it from history; revert-to-default keeps the history.
- **Call history per contact:** clicking a contact expands its calls, grouped by day, 10/20/25/50
  per page, each with duration, summary, a transcript viewer and a CSV download. Transcripts now
  name the other party (`call_party` line, written by `build_worker`); the 15 older calls were
  matched from Plivo's call records by `scripts/backfill_call_index.py` into
  `data/call_index.json`. The CSV escapes cells that start like a spreadsheet formula.
- **Fixes the owner asked for:** a tag created in a contact's phone book now attaches to that
  contact (contact-level tags) and shows in the list; ⋯ on a contact edits only its name and
  numbers; the phone book has its own button; icons flattened (no glow, outline call icon).
- 503 tests (written first, CSV guard mutation-checked), ruff clean, checked in Chrome on real
  data. Owner already had contact "Aayuu"; Claude added "Aditya Nair" (owner's number) with an
  "Owner" tag while testing. Not committed.


**2026-10-24 (Studio becomes a business app: sign-in, dashboard, agents, prompts table).**
- **Sign in / sign up** (`auth_store.py`): the first account owns the workspace; later accounts
  need the owner's invite code (profile). scrypt hashes, sessions as an HttpOnly SameSite=Strict
  cookie with only its SHA-256 on disk, 7-day expiry, 5 wrong passwords lock an email for 5 min.
  Every `/api/` route except signing in answers 401 without a session. **The owner has not
  created their account yet**: the first person to sign up at http://127.0.0.1:8001 becomes owner.
- **Sidebar order** (Claude's pick): Dashboard, Calls, Contacts | Agents, Prompts, Numbers (daily
  work first, setup below). Bottom-left: the signed-in user; click for profile (counts, team,
  invite code, sign out). Top right: `?` tour (10 steps, auto on first sign-in) and notifications
  (`activity.py`, data/activity.jsonl; each links to where the change happened).
- **Agents** (`agents_store.py`, data/agents.json): name, description, several prompts (one "in
  use"), tools (per agent, replacing TOOLS_ENABLED for its calls), call settings (opening line,
  longest call ≤ the server ceiling, ring time), Test call. Numbers route to an agent for inbound
  calls; the old per-number prompt was migrated into "Main line agent" (answers +918065520552,
  history kept). The phone server takes `studio_agent` on /answer and /ws, re-reads the agent at
  stream start (deleted mid-ring = default persona), and `call_agent` is written to the transcript.
- **Prompts page** is a table: name (opens it inside its agent), agent, versions, in use, last
  edited, ⋯ Edit / Change agent / Delete.
- **Dashboard** (`analytics.py`, `call_outcomes.py`): calls, picked up %, successful % (picked up
  and the person replied twice or a lead was saved), avg talk time, minutes, how calls ended
  (picked up / no answer / declined / failed), calls per day, best hour (IST), agents, latest
  calls. Outcomes come from Plivo's hangup callback (`/hangup` on the phone server, token-checked;
  `call.py` and the Studio now pass `hangup_url`) and from "Sync with Plivo" (call records,
  read-only). Not yet seen: a real unanswered call reported by the callback.
- **Contacts:** last call + outcome per contact, Do not call (enforced by the Studio's dial
  endpoint only, not `scripts/call.py`), ⋯ Edit opens the side panel with pencil edits for name
  and numbers (no add-number), tags attach to the contact. Call page fields are one size.
- **Colours:** purple replaced by deep teal + sea blue (calm, trust-coded in fintech), marigold
  kept only for calling actions. CSP, X-Frame-Options DENY and no-referrer on the page.
- 612 tests (written first), ruff clean. Checked in Chrome on a copy of the data on port 8002
  (sign-up, tour, every page, tag fix, prompt move, notifications, profile, XSS in names).
  Claude's slip: an early test run (before conftest covered `AGENT_STORE_PATH`) wrote a test
  agent into the real data/agents.json, which also blocked the migration; deleted and migrated.
  An attack run left one fake outcome line in data/call_outcomes.jsonl; deleted. Not committed.

**2026-10-24 (medium pen-test findings fixed, pushed).** Owner asked to fix the medium findings
and push. Webhook bodies capped at 16KB (413; re-attacked: 50MB and chunked bodies refused in
<0.1s); outcome and activity logs written 0600; owner/member roles (owner alone changes numbers
and credentials, deletes agents/prompts, bulk-deletes contacts, syncs Plivo); `scripts/call.py`
refuses Do-not-call numbers. 629 tests. Still open (low): login lockout can be triggered by
anyone at the machine, forged outcomes by anyone with WEBHOOK_SECRET (Plivo signature check
not done), invite codes never expire, no password change, CSP allows inline scripts, the
dashboard reads every transcript per request. `.env.example` (real keys) still uncommitted.

**2026-10-24 (low pen-test findings fixed, pushed).** /hangup requires Plivo's V3 signature
(`plivo_signature.py`, matched Plivo's own code on 5 cases; **not yet seen on a real Plivo
callback** - if real reports are refused, the log says "without a valid Plivo signature";
"Sync with Plivo" still fills outcomes, and `PLIVO_VERIFY_SIGNATURE=false` turns the check off).
Device cookies keep the owner's own browser out of a stranger's lockout; invites are single-use
and expire in 7 days (new code from the profile); password change signs out other sessions;
the page's script is /app.js and the CSP forbids inline scripts; the dashboard caches each
transcript until it changes. 656 tests. Re-attacked live: stranger locked out while the owner's
browser signed in, invite reuse refused, forged /hangup refused with and without a fake signature.
Remaining: `/answer` and `/ws` still trust WEBHOOK_SECRET alone; style-src still allows inline
styles; the data stores are single-workspace JSON files.

**2026-10-24 (owner: fix every open finding one by one; remove Google; hold Cartesia; redesign;
make CI green).** Done in this order, each test-first, nothing in parallel:
1. **CI** had been red since 8bf6d0e: pipecat-ai/openai were unpinned and CI got pipecat 1.14,
   breaking 9 LLM fallback/timeout tests. `constraints.txt` pins the tested versions; runner
   pinned to ubuntu-24.04, actions bumped to Node-24 versions. Pushed (bb555a4); CI green.
2. **Google TTS removed** (code, checks, `google` extra, tests, `.env`). **Cartesia on hold.**
   Backup voice is now ElevenLabs, voice `EXAVITQu4vr4xnSDxMaL` (the configured Library voice
   is paid-only over the API; checked live).
3. **Backup voice takes over** on the first voice error and the owed reply is asked for again
   (end-to-end test with a refusing fake voice; not yet seen with a real provider failure).
4. **/answer and /transfer need Plivo's signature; /ws needs a single-use stream token.**
   Verified on a real call to the owner (ddedb4fd): Plivo's signed /answer and /hangup passed,
   the stream token was accepted, the outcome was recorded; old-style and replayed /ws refused.
5. **.env.example** restored to the template (it held real Deepgram/Groq/ElevenLabs keys, all
   already in .env); a test now fails if a real-looking key ever lands in it.
6. Conversation fixes in code: no filler over a caller still talking; Hindi filler after a
   Hindi turn; "Cairo AI" -> "Kaho AI" and Bengali -> Devanagari in transcripts; repeated
   sentence dropped; replies capped at REPLY_MAX_SENTENCES (3).
7. **Studio redesigned**: IBM Plex Sans/Mono, neutral light theme + system dark theme, fixed
   sidebar (Operate / Configure), no aurora/glass/gradients. Checked in Chrome, both themes.
697 tests, ruff clean. Not committed (only the CI fix was pushed, as asked).
Claude's slip: a `.env` listing meant to mask values printed them into the session log
(Deepgram, Smallest, ElevenLabs, Cartesia, Google keys). Rotate them.
On ddedb4fd the voice started in Hindi mode (SMALLEST_LANGUAGE=hi) and switched to English 2s
in when the caller's first words were detected as English; every line of the call was English.
The persona still has unfilled placeholders ("NBFC Name", "[LOAN ID PLACEHOLDER]") that the
agent read aloud. Still open: turn timing (needs measured tuning), reply language is only
prompted not enforced, "Kaho AI" inside Hindi sentences (owner's spelling pick), concurrency
and a full Hindi call untested, DPDP question with the CA.

**2026-10-24 (voice Suri, "KahoAI", fast opening; everything pushed).**
- `SMALLEST_LANGUAGE=en` (owner said yes) and `SMALLEST_VOICE_ID=suri` (owner liked Suri,
  Lakshmi, Manmeet; Suri in use). The brand is always spoken from "KahoAI" (`BrandNameFilter`),
  the spelling the owner picked from the brand samples.
- **Fast opening:** the notice is cached at startup and sent the instant the stream opens.
  Real call 831f85db: pickup -> notice 340ms, -> greeting 2.21s (were ~1.8s and 5.58s). A
  ~0.65s silence remains between the 1.2s notice and the greeting while Deepgram connects.
- **Caught before shipping:** the first version hung the server at startup (the real Smallest
  service held the one-off synthesis pipeline's EndFrame and cancel; the fake test voice did
  not). Every step is now bounded, warm-up caps it at 20s, and tests use a voice that never
  shuts down. The server never started in that state; no call was affected.
- 723 tests, ruff clean. Committed by concern and pushed; CI checked after the push.

**2026-10-25 (owner: start the server; calls returned 404).**
- The owner's PayTrace API had taken `127.0.0.1:8000`, so the public tunnel reached PayTrace and
  the Studio's pre-dial check got a 404. Started the phone server on `PORT=8010` (notice cached,
  1.76s), stopped the old copy on 8000, and repointed the owner's running ngrok tunnel to 8010
  through its local API. Public `/answer` now reaches Kaho AI (403 unsigned, as it should).
- PayTrace keeps running locally but has no public URL until the tunnel is pointed back.
- No code changed. Handoff updated and pushed.
- Later: the Studio's "WEBHOOK_SECRET does not match" error was a Studio started before the
  signed pre-dial check (`6d0e90e`), still sending it unsigned. Restarted it. While diagnosing,
  Claude printed `WEBHOOK_SECRET` unmasked in a log line; rotated in `.env`, both servers
  restarted. The `backend/` Node app then took 8010; the phone server moved to **8765**
  (`.env` updated), tunnel repointed. Signed pre-dial check passed (200), nothing dialled.

**2026-10-25 (owner: move the Studio to its own React frontend and Node/Express backend, MVC,
built to scale; then "complete this session and start the server").** A second session, alongside
the voice one above.
- **Built: `backend/`** (untracked, not committed). Node 22+ / Express 5, MVC: `src/models` (SQL
  only), `src/controllers`, `src/routes`, `src/middleware`, `src/services` (dialler, Plivo sync,
  V3 signature, live events). PostgreSQL 16 (`kaho_studio`), migrations in `src/db/migrations`.
  It is a feature-for-feature port of `admin.py` and its stores, so the API matches what
  `admin_app.js` calls. **Runs now on `127.0.0.1:8020`** (`cd backend && npm start`); its `.env`
  is `backend/.env` (gitignored, fresh `SECRETS_KEY` / `INTERNAL_API_TOKEN`, call settings copied
  from the root `.env`, `WEBHOOK_SECRET` re-synced after tonight's rotation).
- **Scale and durability:** stateless workers (`WEB_CONCURRENCY`, node cluster, graceful
  shutdown), every query bounded by `statement_timeout`, row locks/transactions instead of
  whole-file rewrites, sign-in lockout in Postgres (shared, survives restarts), rate limits in
  Redis when `REDIS_URL` is set, live transcript fanned out across processes via
  LISTEN/NOTIFY, dashboard and paging done in SQL. Provider credentials encrypted at rest
  (AES-256-GCM). Old scrypt hashes import as they are, so passwords keep working.
- **Voice <-> Studio contract (built, not yet used by the voice service):** `/internal/v1`,
  bearer `INTERNAL_API_TOKEN`: `GET call-config?agent_id=|number=` (never errors), `GET dnc`,
  `PUT calls/:id` (outcome), `POST calls/:id/events` (transcript lines, re-masked on arrival with
  a port of `masking.py` checked against Python's output). Until `server.py` calls these, the
  voice service still reads `data/*.json`, so **the old Studio (8001) remains the one calls obey**.
- **Data:** `npm run import:legacy` copied data/ and logs/calls into Postgres (1 user, 1 agent,
  20 calls, 968 transcript lines); safe to re-run.
- **Tests:** 81 (vitest + supertest on a real Postgres test DB), written first and shown red;
  lint clean. They include Plivo signatures equal to Python's byte for byte, a fake Plivo and
  voice server, a never-answering Plivo, masking, and the live stream.
- **Pen test, run live on the server:** CSRF from another origin 403, DNS-rebinding Host 403,
  forwarded header 403, internal API without/with a bad token 401, SQL injection in sign-in
  refused, path traversal in a call id refused, 200KB body 413, login flood 429 by attempt 21,
  no session tokens or bearer tokens in the log, bad JSON gives no stack. Load: 2,000 parallel
  connections for 10s, about 15K req/s, no crash, but nearly all were 429: one IP hits the
  600/min API limit, so real users behind one office NAT would be throttled (finding, not fixed).
  Reasoned only: contacts list returns every contact (no server paging); the live stream has no
  per-user cap on open connections; `PUBLIC_SCHEME=http` exists for tests, refused in production.
- **Not done:** `frontend/` (React) not started; moving `apps/voice`, `recordings/`, `leads/`,
  `logs/` into a `voice/` folder was deferred because this other session was editing those files;
  wiring `server.py` to the internal API; nothing committed.
- Port clash caused here: this backend first bound `127.0.0.1:8010`, which the voice server had
  just moved to; it now uses 8020 (see the entry above for the voice side).

**2026-10-25 (owner: the bot said "One moment" while I was silent; greeting within 1.5s; the
first line must always be completed).**
- Cause, call 892bf848: a nearby voice (Meet audio) was taken for the caller 0.3s into the
  greeting and cut it to "Hello,"; gpt-oss-20b answered "Hey. I'm with b" with a capture_lead
  missing `reason`; Groq rejected the turn; no reply, so the filler, then the apology at 10s x2.
- Fixed, test-first (red shown each time): the caller is muted through notice and greeting;
  Deepgram connects in the background; a `tool_use_failed` turn is retried once without tools;
  `capture_lead` has no required fields; a lead name must be a whole 2+ letter word the caller
  said; "No request specified"-style reasons refused. 743 tests, ruff clean.
- Measured on 4 simulated calls (real Deepgram/Groq/Smallest through the live server, no phone):
  greeting heard 1.30-1.49s after pickup (1.80s on 892bf848); 12s of caller silence after it
  produced no filler.
- Pen test, run live: speech over notice and greeting ignored; speech after the greeting heard
  and answered; replayed/made-up stream token, forged signature, wrong secret, unsigned /answer
  all 403. The bad-lead replay against real Groq: 3 of 12 tried name "b", 0 saved. Findings,
  not fixed: anything said during the greeting is lost (accepted by the owner); persona
  placeholders ("[NBFC NAME]", "[LOAN ID PLACEHOLDER]") are read aloud. The tool-rejection retry
  was not triggered live (Groq did not reject in 8 replays); unit tests only.
- Simulated calls' transcripts and recordings (fake number +910000000001) were deleted.
- The backend session plans edits to server.py, recording.py, tools.py (leads writer),
  scripts/call.py, admin.py; it was told to pull this push first.

**2026-10-25 (owner: finish the rebuild, organizations + strict RBAC, a calling
window, the security fixes, paged contacts, real URLs; then commit and push).**
Same `backend/` and new `frontend/`, both committed this time (not yet run in
production). The voice pipeline (`apps/voice`) is unchanged.

- **Organizations + RBAC (strict).** Anyone signing up without an invite creates
  an organization and is its owner; an invite code joins that organization as a
  member. Roles owner > admin > member. Every customer row carries `org_id`;
  models filter by it AND PostgreSQL row-level security enforces it underneath,
  so one team cannot read another's data even if a query forgets the filter.
  The app runs as a restricted role `kaho_app` (no BYPASSRLS) inside per-request
  transactions (`inOrg`); `asSystem` is the only cross-org path (sign-in, voice
  service, imports). Proven by `tests/tenancy.test.js`, including a test that
  connects as `kaho_app` and confirms it reads zero rows across teams and that a
  cross-org INSERT is refused by the database.
- **Calling window** per agent (Agents → Call settings): off by default, else
  calls go through only between a start and end time in a chosen time zone
  (overnight windows work). Outside it, placing a call returns the exact popup
  message the owner asked for and dials no one. `Agent.inCallWindow` +
  `tests/callwindow.test.js`.
- **Contacts are paged and searched on the server** (`/api/contacts?page=&per_page=&q=`),
  so the page stays fast at 100k+ contacts; a small `/contacts/lookup` feeds the
  call form's type-ahead. DNC is in each contact's ⋯ menu; a DNC contact is never
  dialled (TRAI) until someone clears it. `tests/paging.test.js`.
- **Security fixes done (backend):** the voice-service API is on its own port
  (:8021, 127.0.0.1), off the public one; the everyday rate limit is keyed per
  session (so a whole office behind one address is not throttled as one person)
  with a high per-IP flood ceiling above it; sign-in lockout is two-tier
  (per email+address fast, per email slow) and lives in Postgres; sessions time
  out after 12h idle as well as 7d; owners/admins can remove members and end
  sessions at once; live-transcript streams are capped per user; start-up refuses
  to boot if a port is taken, if `SECRETS_KEY` is wrong (a canary), or if RLS/the
  restricted role is not in effect; provider credentials are encrypted at rest
  (AES-256-GCM). Re-attacked live: CSRF/forged-origin/bad-Host/oversized/bad-JSON/
  SQLi/path-traversal all refused, internal API 404 on the public port and 401
  without its token, no secrets in the logs.
- **Real URLs:** React Router, one path per screen. SPA fallback is required in
  production (serve index.html for any path), noted in `frontend/README.md`.
- **Tests:** backend 108 (vitest + supertest on a real Postgres test DB), written
  first; both lints clean; frontend builds.
- **Storage stays as the owner is handling it:** data lives in local Postgres
  (`kaho_studio`); the owner is moving Postgres + recordings to Supabase and gave
  no URLs yet, so no cloud writes were added. The live-stream "each connection
  polls the DB" is left for later by the owner's decision (the per-user cap is in).
- **Running now:** backend `127.0.0.1:8020` (voice API :8021), frontend dev
  `localhost:5173`. `backend/.env` holds fresh `SECRETS_KEY`/`INTERNAL_API_TOKEN`
  and the call settings; it is gitignored.
- **NOT done, scoped for next:** the voice-server (Python) hardening is a separate
  tested pass, bind 127.0.0.1, reject replayed Plivo nonces, rate-limit `/answer`,
  write `recordings/` and `leads/` as owner-only (0600), refuse to start if the
  port is taken, and check DNC against the Studio API on outbound. These touch
  live-call paths and need real-call verification, so they were not done blind in
  this session. Also not done: wiring `apps/voice/server.py` to the new
  `/internal/v1` API (it still reads `data/*.json`), and moving `apps/voice`,
  `recordings/`, `leads/` into a `voice/` folder. The dialler still carries the
  webhook token in the callback URL for compatibility with the running voice
  server; moving it out of the URL is part of that voice-server pass.

### 2026-10-25 (evening), Claude session kahoai-voice-2d

- Owner asked: phone-number edit and tag creation back in the contact editor; how many calls in
  parallel; bulk calling from a CSV through any agent; every agent call setting working, nothing
  demo; a fuller, prettier sidebar that stays folded and opens; phone/tablet/laptop; working invite
  codes; Supabase. Then, mid-session: their number looked replaced; hover-to-open sidebar; "KahoAI"
  heading with the organization as subheading; create more organizations; panel-style toggle.
- Found: the new Studio and the phone server were not connected. The phone server read
  data/agents.json, so a new-Studio agent was refused ("unknown agent") and opening line / prompt
  edits never reached calls; only the calling window and ring time (both applied at dial) were real.
  Fixed with studio_link.py; verified on a simulated call.
- The "wrong number": Claude signed a test account into the owner's Chrome at localhost:5173 (one
  cookie jar), so the owner saw the test organization's fake number. Nothing of theirs changed.
  Claude signed the test account out; later browser tests used 127.0.0.1:5174 (its own cookies).
- Tests: Python 761, backend 137, frontend 9 (node --test), all green; lints clean; build ok.
- Pen test run live (local): bulk API with no consent, injected `parallel`, another org's agent /
  number / bulk run, >1MB body, junk row shapes, SQL in numbers, XSS names in contacts/tags/bulk
  rows/org names (rendered as text), cross-site Origin, no session, internal API without/wrong token
  and on the LAN address, number edits to junk or guessed ids, switching into the owner's org,
  junk invite codes: all refused or neutralised. Reasoned only: double-ring across two runs, run
  fairness between organizations, consent being a checkbox.
- Findings from the pen test: **all fixed later the same evening** at the owner's request (see the
  entry below).
- Pushed `bf13836`..`b117c46`; CI #47 green (1m37s). The other session pulled cleanly and stays out of
  backend/src and frontend/src. Still owed: a real phone call (ideally two at once) to confirm the
  Studio-driven opening line and timings on a live line.

### 2026-10-25 (late evening), same session: the findings fixed

Owner: "fix all the findings". Each one test-first (red shown, then green), then checked live:
- uvicorn's logs wrote `token=<WEBHOOK_SECRET>` -> `MaskSecrets` filter on every uvicorn handler
  (`uvicorn_log_config()`). Live: a probe and a simulated call left `token=***` in the log and the
  real secret nowhere in it. Server logs are now safe to read, but keep masking reads anyway.
- Same person on two lists called twice -> nobody is called again by a bulk call within
  `BULK_REPEAT_HOURS` (24) of any call to them in that organization, bulk or by hand ("skipped:
  already called in the last 24 hours").
- Bulk calls at any hour when the agent's window is off -> they keep to 09:00-21:00 IST then.
- Another organization's number accepted when a run is made -> refused at creation (and a number that
  cannot call yet).
- One organization taking all 10 slots -> with N organizations dialling, each gets at most 1/N.
- `scripts/import-legacy.js` could not run (missing helper, no org_id) -> `importLegacy()` imports into
  one organization (new, or `--org`), idempotent, tested.
- Not a bug, left as designed: a phone number belongs to one organization, because inbound calls are
  routed by number.
- Tests: backend 144, phone server 765, frontend 9; lints clean.

### 2026-10-28, Studio production-readiness pass (security, new endpoints, five new pages)

Owner gave a 5-area spec (auth audit/polish, dashboard real-data check, every API working, five
new sidebar sections, Tool Calls, Tags, Error Logs, Settings, Live, and a Contacts page rework
to an exact layout) plus a standing security-hardening ask, and said "go ahead" on the 7-phase
plan. Phases 0-2 (security hardening, auth frontend polish, consent/error-log migrations) were
done earlier in this same session (summarized before a context compaction); this entry covers
Phases 3-6 plus the pen test, picked up fresh after a usage-limit reset with no user messages in
between.

- **Phase 3, new backend endpoints.** `Call.toolCalls()` (already added pre-compaction) got its
  route/controller: `GET /api/calls/tools` (tool-call history, `limit` clamped to 1-200). Added
  `Call.activeCalls()` (ringing, or answered with no `ended_at`, started in the last 2 hours) and
  `GET /api/calls/active` for the new Live page. Settings reused the existing
  `workspaceController.settings` (already real; no new endpoint needed).
- **Phase 4, Dashboard polish.** Error state now shows a plain message and a Retry button instead
  of hanging on a blank screen when `/api/dashboard` fails. A "N calls live" pill (polling
  `/api/calls/active` every 10s) appears next to the day-range selector and links to `/live`.
- **Phase 5, Contacts rework.** Tabs (All / Consented / DNC) filtering on the new `consent` column;
  row checkboxes with select-all and bulk actions (mark consented, mark DNC, admin-only delete);
  a rows-per-page selector (10/25/50/100); a consent badge column; a TRAI/DND outbound-consent
  notice banner above the list. Kept the existing name/number/tags/last-call columns and the
  existing edit-contact modal unchanged.
- **Phase 6, five new sidebar pages.** Tool Calls (reads the new endpoint), Tags (full CRUD against
  the existing `/api/tags` routes, the first draft wrongly assumed a `/api/contacts/tags` path and
  a `{tag, count}` shape; corrected to the real `/api/tags` routes and `{id, name, color}` shape
  after reading the controller and model), Error Logs (reads `/api/errors`, level badges), Settings
  (read-only view of org/phone/call-limit/tools config from the existing endpoint), Live (polls
  active calls every 5s). Wired into `App.jsx` routing and `Layout.jsx`'s `NAV`/icon set (added
  `live`, `tool`, `tag`, `warn`, `settings` icon paths and `.badge`/`.tab-btn`/`.settings-grid` CSS).
- **Bug caught by the build, not by a human:** a shell `sed` pass meant to strip a stray unicode
  character in `Contacts.jsx` instead mangled every curly quote in the file into ASCII, which broke
  `vite build` (JSX string literal split by an unescaped quote). Fixed by hand; frontend build was
  run again immediately after to confirm, not just assumed clean.
- **Tests, written for the new behaviour (test-first per CLAUDE.md):** two new cases in
  `calls.test.js` (tool-call listing counts and ordering; active-call listing returns an in-progress
  call). 154 backend tests pass total (152 carried over + 2 new), 16 files, ~23s. Frontend
  `vite build` clean (61 modules, no warnings).
- **Pen test, run for real against the local vitest/supertest test server** (per CLAUDE.md, "attack
  what was just built... before a push"), using a scratch test file deleted after the probes ran
  (not committed, not left in the suite):
  - Tenant isolation on `GET /api/calls/tools` and `GET /api/calls/active`: org B got zero rows for
    org A's tool calls and active calls. **Held.**
  - Unauthenticated requests to `/api/calls/tools`, `/api/calls/active`, `/api/errors`: all 401.
    **Held.**
  - A member (non-admin) in their own org can still read their own org's tool calls and active
    calls, confirmed as intended (read-only, not an admin-gated action).
  - SQL-injection-shaped strings (`' OR 1=1 --`, `'; DROP TABLE contacts; --`) in the `consent`
    query filter and in a contact-update `consent` body value: both neutralised by the existing
    whitelist check in `Contact.js` (invalid value either ignored or 400, never executed).
  - A 200KB error message sent to `/internal/v1/errors`: clamped to 2000 chars by
    `ErrorLog.add`'s `MAX_MSG`, no storage bloat. **Held** (the scratch test's own expectation
    was wrong here, not the code, corrected before reporting).
  - **Finding, not fixed:** `/internal/v1/errors` accepts a caller-supplied `org_id` with no check
    that the caller (anything holding the shared `INTERNAL_API_TOKEN`) is actually associated with
    that org. Any part of the voice service (or anyone who extracts the token) can write an error
    log entry that shows up in *any* organization's Studio error list. The internal API's existing
    trust model is "whoever has the token is the voice service"; this is the first endpoint on it
    where the caller picks which org's user-visible data it writes to, rather than reporting on a
    call it already owns.
  - **Finding, not fixed:** `Call.activeCalls()`'s `WHERE` clause filters on the calls table's raw
    stored `status` column (set by the outcome webhook: ringing/answered/declined/no_answer/failed),
    but the JSON it returns reuses the same field name for a *different*, computed status (derived
    from `STATUS_SQL`/`has_transcript`, used everywhere else in the API for display). A call can
    match the live-call filter on its raw status while the response shows a different computed
    status for the same field, a data-consistency bug, not an authz or injection issue.
  - call_id on the internal errors endpoint isn't format- or ownership-validated, low severity,
    used only for display grouping, never for auth.
- **Nothing committed or pushed.** Working tree has 23 modified files and 11 new ones (listed in
  `git status`, reproduced in section 2); `main` is still level with `origin/main` at `786033a`.
- Next: owner reviews the Contacts rework and the five new pages in the browser (not yet checked
  in Chrome this session, only `vite build` and the API tests were run); owner decides on the two
  pen-test findings above; then commit and push when asked.

### 2026-11-03: connected the Studio to Supabase; leads and recordings now mirror there too

Owner asked to "make the project live local" and push everything. Found the 2026-10-28 work
(`260932f` and the commits folded into it) had already been committed and pushed by the time this
session started, git log showed it on `origin/main` already, contradicting this file's own
"uncommitted" note from that date (now corrected above). Ran the full gate before touching
anything: 768 voice tests, 158 backend tests, frontend build, ruff, eslint, all green at session
start. Started all three services locally (backend :8020/:8021, Vite :5173, phone server :8765);
pen-tested the running servers for real (forged/unsigned `/answer`, `/hangup`, `/transfer`, `/ws`,
`/internal/v1/errors`, all correctly rejected; grepped the live log for unmasked secrets, none).
Committed and pushed the pre-existing uncommitted diff as three concern-split commits
(`4c3e54d`/`4f370ce`/`aa1a372`): `CallHealth` error-reporting to the Studio, a background
Plivo-sync runner, and frontend tag-cache/logo/route-alias polish.

**Then connected the Studio's database to Supabase**, walking the owner through the dashboard live
(region = `ap-south-1`/Mumbai per `CLAUDE.md`'s own DPDP reasoning; session pooler, not the
transaction pooler the code already refuses; the CA cert for verified TLS, not just encrypted).
Two secrets were pasted into the chat in the process (the DB password, reset once already; the
`sb_secret_...` Storage key, not yet rotated, both noted above). Applied all migrations directly
against Supabase; restarted the backend against it; confirmed via a real HTTP round-trip
(`401` on an unauthenticated `/api/auth/me`) that it was actually serving from the new DB, not
just that migrate succeeded.

**Owner then asked, in order: "build the transcript/leads piece" and "tell me what to do for
recordings, unmasked, as-is."** Investigated before building: discovered masked
transcripts/summaries were *already* flowing into Postgres from an earlier session's
`studio_link.EventSink` → `/internal/v1/calls/:id/events` → `Call.ingest` path, nothing to build
there, it just needed `DATABASE_URL` pointed at Supabase, which it now was. Leads were the real
gap: `capture_lead` wrote only to a local file; `Call.ingest`'s own "tool" event handling discarded
the tool's `text` payload entirely. Built `leads` end to end, test-first (5 backend tests written
red first, then `Lead.js`/`leadController.js`/migration 007/route wiring; 2 voice tests for
`capture_lead` calling a new `CallContext.report_lead` hook, mirroring `report_error`'s existing
pattern). Verified live: a lead posted through the real endpoint landed in the real Supabase table,
confirmed by direct query. Pen-tested live: unauth/wrong-token both `401`; a SQL-injection payload
in `phone_source` landed as inert parametrized text and the enum fallback caught it; a 10,000-char
name was clamped server-side to 500; table stayed intact; test rows cleaned up after.

For recordings, walked the owner through creating a Storage bucket (`call-recordings`, private)
and getting the new-style `sb_secret_...` key (Supabase's service-role equivalent), the latter
also got pasted into chat, flagged for rotation. Verified the Storage REST API's exact shape
against the live endpoint with throwaway `curl` probes (confirmed bucket privacy, unauthenticated
public read got `400`, before writing any code against it, not after). Built
`recording_upload.py` test-first (9 tests: successful upload, Opus-vs-WAV fallback, retries on
429/5xx, no retry on a refusal, missing file, connection error, all red before the module
existed), then wired `CallRecorder.close()` to schedule it as a background `asyncio.Task` (3 more
tests: scheduled when an upload fn is given, never raises on failure, never scheduled when there
was no audio to save). Verified live end to end: a real 1-second tone recording went through the
real `CallRecorder`, got Opus-encoded by the real `ffmpeg` on this machine, uploaded through the
real upload function, and was confirmed present in the real Supabase Storage bucket before being
deleted. Full suites green throughout: 783 voice tests (771 + 12), 163 backend tests (158 + 5),
ruff and eslint clean.

Committed as two concern-split commits and pushed on request: `877930b` (leads) and `fa89539`
(recordings). Rewrote this file's state sections (1/3/4/5/6) to match; see "Owner actions open" at
the top for what the owner still needs to do (rotate the Storage key, lock down Supabase's network
restrictions, decide on cloud-recording retention). **Not done this session, still owed:** no real
phone call has exercised either new path (`report_lead` or `recording_upload`) end to end, only
direct script calls and the test suites have. The 2026-10-28 pen-test findings and browser review
are still outstanding, untouched this session.

### 2026-11-07: handoff review and Supabase URL check

Read this file against `git log` and `git status`: it was stale (last entry 2026-11-03, five commits
behind; `main` == `origin/main`, tree clean). Rewrote the header to cover the five commits above.
Checked the Supabase settings in `.env`, `backend/.env`, the frontend headers and the backend config,
and probed the project URL (REST `401`, bucket not publicly readable). Finding: the phone server's
`.env` has all three Supabase values, `backend/.env` has none of them, so recording playback in the
Studio returns 503. Nothing was changed except this file. Detail for the five commits is in
`CLEANROOM.md` (rows dated 2026-11-07) and `backend/README.md` ("Supabase: lock-down, search and
recordings"). Sections 3 to 6 were not rewritten this session and still describe the 2026-11-03 state;
the test counts there (783 voice, 163 backend) are out of date (the 2026-11-07 CLEANROOM row records 801
voice tests).

### 2026-11-07 (later): Supabase fixed and verified

Owner: "do all that", no key rotation needed (keys are ours only). Done: the three `SUPABASE_*` values
copied into `backend/.env` and the backend restarted; `harden_recordings_bucket.py --apply` run (bucket
private, 50 MB cap, audio types only); **cloud recordings now expire** (`recordingRetentionRunner.js`,
hourly, `RECORDING_RETENTION_DAYS` default 60, test-first, 5 tests). Live two-organization test against
real Supabase (two fresh accounts, one agent and call each, real Opus upload through
`recording_upload.upload_recording`): each org played its own recording through the signed link
(`audio/opus`), the other org's recording and transcript gave 404, search found nothing across orgs,
an anonymous request gave 401. Test orgs, calls and objects deleted afterwards (DB back to 1 org, 1 user,
1 call; bucket empty). Storage layout is `<yyyy>/<mm>/<call_id>.opus`, NOT per organization; isolation
rests on the API's org check. Network restrictions deliberately left open: the only sensible allow-list
is the Mumbai server's IP, which does not exist yet; a home IP would lock the Studio out when it changes.
`tests/hardening.test.js` fails 5 on the local test database (no `anon` role there; fails without
today's changes too); the same checks pass against real Supabase. Not committed.

### 2026-11-07 (evening): voice back to meher, live transcript bubbles, call-log review

Owner heard `suri` say things wrongly: `SMALLEST_VOICE_ID` is `meher` again (`.env`; phone server restarted,
`check_providers` OK for Smallest). Live transcript showed one bubble per word: the phone server sends the
agent's words as captions one at a time; `frontend/src/transcript.js` now joins them into one bubble per
stretch (caller's interim text replaces itself; the finished turn replaces captions), 5 tests, build and
lint clean. Call logs `db32d982` and `a09853f2` (agent "task REMinder", `ag_ec797f807341`): the agent's own
prompt tells the model to use `get_tasks`, `mark_task_done`, `reschedule_task`, `add_task` (not tools we
have; only `end_call` and `capture_lead` are on) and holds unfilled `{{user_name}}`-style placeholders;
see the session reply for what that caused. Prompt not changed (owner's content). Not committed.


### 2026-11-07 (night): call fixes

Code (test-first, 805 voice tests, ruff clean): empty model reply becomes a spoken "could you say that once
more?"; more Indian scripts mapped to Devanagari; `VOICE_RULES` made more human and told Hindi verb forms must
match the persona. Studio data (Supabase, not in git): agent `ag_ec797f807341` (Ria) has a new prompt version
(old one kept in its history): no invented tools or placeholders, honest that it has no task list, professional
off-topic redirect, Hindi as a woman; opening line now "Hi, this is Ria, an AI assistant calling from Kaho AI."
Spot-checked live against Groq on 6 lines. No real call yet with these changes. Not committed.

### 2026-11-07 (late): tools cannot be asked for unless they are attached

Owner's spec (pasted) for a full Tools system; this session did the parts that close the outage, test-first.
**Done:** (1) `promptCheck.js` refuses a prompt naming a tool the agent lacks, on prompt save AND on taking a
tool away, in plain words; verified against live Supabase with the original broken Ria prompt. (2) `VOICE_RULES`
now always says "Only use the tools you were given. If none fits, answer in words." (3) The no-tools retry
carries "Answer in words only; do not call any tool."; the tool the model tried is parsed, logged and stored as
a `tool_rejected` transcript event, shown in the Studio's live transcript. (4) Sidebar "Tool Calls" -> "Tools".
`TOOL_CATALOG` moved to `toolCatalog.js` to avoid an import cycle. 811 voice tests, 200 backend tests, 20
frontend tests, ruff/eslint clean; `hardening.test.js` still fails 5 on the local test DB (no `anon` role,
pre-existing). **Not built:** custom API tools, the capture ("save what the caller says") tool, task tools and
their table, the `{{` variable picker, Save-vs-Publish with rollback, the tool-call history tree. No real call
yet with any of this. Not committed.

### 2026-11-08: the Tools system (all eight steps), built autonomously

Read `PROGRESS.md` first: it lists each step with its commit, every decision made, and the
final review. In short, on top of `4d02d6a`: Save/Publish with versions and rollback (`1e5b235`),
"Save what the caller says" (`4692c42`), tasks and the four task tools plus API keys
(`c452beb`), look up contact details (`2f1c298`), the `{{` picker and filled-in prompts
(`59680d3`), customers' own API tools (`8219771`), the Tools history tree (`3dd6fab`), and
Test this agent with Publish gating (`794ba9d`), then `1aa44ac` for what an end-to-end run found.
Migrations 009 to 015 are applied to the live Supabase database; Ria is published version 1,
unchanged. Suites at the end: 844 voice, 341 backend (the 5 `hardening.test.js` failures are the
known local-database ones), 20 frontend; ruff and eslint clean. Nothing is pushed. The phone
server was restarted at the end so the voice-side changes are live.

**Open, and needs the owner:**
1. **`GROQ_API_KEY` is not in `backend/.env`.** "Test this agent" says so and Publish asks for an
   admin override until it is. The key is in the root `.env`; copying it is the owner's call.
2. **Security findings from the live pen-test, reported and NOT fixed** (CLAUDE.md): (a) the
   address check lets `https://[::ffff:169.254.169.254]/` through at save time; it fails closed
   when run only because the bracketed host does not resolve, which is luck, not design; (b) a
   name is resolved once to check it and again to call it, so DNS rebinding could slip between
   the two; (c) wrong API keys are never throttled (150 in a row all got 401), harmless at 24
   random bytes but unlimited; (d) loopback `http` addresses are allowed unless
   `NODE_ENV=production`, so production must set it.
3. **No real phone call was placed**: that needs the owner's number and consent. Exercised
   instead: the real voice-side tool code against the live Studio and database, and the real
   model for a refused tool (it reached for `get_balance`, our retry answered in words, the name
   was logged). Still unproven on a real phone call: all of it.
4. Not built, by design or for lack of a decision: CSV task upload; a diff between versions; a
   warning when "Save what the caller says" is attached with no questions set; the Test does not
   include the live call's voice rules.

### 2026-11-08 (later): language modes, and the late first replies

Owner: the agent should follow the caller's language each turn, there should be an English / Hindi /
mix option in the call section, and the first two replies were late. Done and live (both services
restarted): **`language.py`** with four modes, set on the agent (Call settings tab, published like the
prompt) and per call on the Calls page; **`SMART_TURN_STOP_SECS`** (1.5, was Pipecat's 3) and a warm
model connection for the late replies. Measured on the real model: 107 of 108 replies in the right
language over 3 repeats; the one miss was Hindi-only mode saying a quoted English closing line.
**Not verified on a real call:** the new reply timing (expected: the 3.0s waits become at most 1.5s, so
about 2.1s instead of 3.6s at worst), and how the pinned voice sounds for Hindi-only and Hinglish.
`turns.jsonl` stopped being written after 2026-11-03, so the Nov 7 calls had no timing; not
investigated. Not committed until the end of this entry's session.

### 2026-11-08 (night): Calls page, agent Call history, files in Supabase, pagination, tidy-ups

Done and live after a restart: a shared call dialog (Play recording and Download transcript side by
side, no file type shown, the CSV as a button at the bottom) used on Calls and on each agent's new
Call history tab; `transcript.txt` download; every list page paged with one footer; Tasks no longer
goes blank (an error boundary now catches any page crash); sidebar fixes; Contacts last call is the
outcome and the day; the Dashboard chart explains itself; Your own tools is compact with a plain
explanation of how it differs from Tools; the recording notice is off by default and the agent says
it is recorded if asked; `end_call` always says goodbye; Supabase files are named for the person and
time with the transcript beside the recording (migration 016; the bucket now allows text/plain).
Em dashes are gone everywhere. 901+ voice tests, 369 backend (plus the 5 known), 36 frontend.
**Still open:** none of the voice-side changes have been heard on a real call; the Supabase naming
has run only against a fake Storage, so the first real call after this is the check; transcripts of
unrecorded calls never expire.

### 2026-11-08 (late night): roles, settings tabs, icons, assistant, notifications, research

Done and live (backend restarted, migrations 017 and 018 applied to Supabase): six roles
(owner, admin, manager, agent builder, caller, viewer) from one table in `models/permissions.js` that
the server enforces and Settings prints; people who join by invite start as viewers; the one existing
account is the owner. Organization-wide call rules (calling hours and a cap on call length) set by an
admin in Settings, enforced on every call, bulk included. Profile icons from a server-kept list. Settings
has four tabs. Notifications close on an outside click and mark what is new. The chat assistant
(`models/Assistant.js`, `components/Assistant.jsx`) proposes tools and questions from plain words and
saves only after a yes. Every page offers the same page sizes, 10, 25, 50. Competitor comparison is in
`docs/COMPETITIVE.md`.
**Needs the owner:** the assistant and "Test this agent" both need `GROQ_API_KEY` in `backend/.env`;
until then they say so. Nothing has been tried by eye in a browser. The voice-side changes of earlier
today are still unheard on a real call.

### 2026-11-08 (night): Kaho Builder tuned, and the competitor gaps closed where possible

Kaho Builder builds at once with Undo (measured 16 of 16 on the real model across eight phrasings; opt-in
live test `GROQ_LIVE`). New: templates, knowledge base (`search_knowledge`, Studio and voice), call webhook
(migration 019), public API calls, bulk retries (021), voicemail hang-up setting, usage page, call sentiment
(022). Migrations 019 to 022 are applied to the live Supabase. All LLM calls in the Studio use the key in
`backend/.env` through `models/llm.js`. Local test DB needed the `anon` and `authenticated` roles created
(done). Looked at in a real browser: Builder panel, Usage, Settings webhook tab, New agent templates,
agent Knowledge tab; two layout bugs found and fixed that tests could not see.
**Not verified on a real call:** voicemail hang-up, the knowledge tool, the webhook against a real receiver.

### 2026-11-08 (late): audit log, keypad input, pen-test

Audit log (migration 023, applied live): append-only, the app role can only insert and read; Settings, Audit log
tab, searchable, 10/25/50, spreadsheet export. Role changes now name the real role. Keypad input
(`DTMF_INPUT`, off): Pipecat's aggregator turns pressed digits into "DTMF: 12#"; not tried on a real call.
**Pen-test findings (reported, NOT fixed, owner decides):**
1. An https address of 127.0.0.1 or localhost passes the address check even in production (also as 2130706433,
   0x7f.1), so a tool or the call webhook can be pointed at the Studio's own machine.
2. The Builder writes the model's description and input names into the agent prompt without stripping
   newlines, so a hostile or confused model can add whole prompt lines.
3. No rate limit on the Builder: 80 messages in a row made 80 model calls.
4. No limit on an API key placing calls: 60 requests in a burst placed 60 calls (consent is only asserted).
5. Any team member, a viewer included, can read the webhook address, which may carry a token in its query.
6. Undo accepts any tool id of the organization, not only ones the Builder made (needs the tools permission).
7. A knowledge document's text is returned to the model verbatim, so a document can carry instructions
   (only people who can edit agents can add one).

### 2026-11-08 (late): pen-test findings 1 and 4 fixed

1. In production the address check refuses anything on this machine or its network: loopback, `localhost` and
   `*.localhost`, `.local`/`.internal` names, and every IPv6 disguise (mapped, compatible, NAT64, 6to4, hex forms),
   and a name is refused if any address it resolves to is private. Plain http to localhost still works while
   developing. **The local Studio runs with `NODE_ENV=development`, so the loopback block is off here; the
   deployment must set `NODE_ENV=production`.** Known gap left: the name is resolved once to check and again
   to connect (DNS rebinding window).
4. Placing calls through the API is limited per organization: `API_CALLS_PER_MIN` (10) and
   `API_CALLS_PER_DAY` (500), shared by all keys. Reading calls and agents is not slowed. The consent flag is
   still only asserted by the caller. Findings 2, 3, 5, 6 and 7 remain open.

### 2026-11-08 (night): the remaining pen-test findings fixed

2: everything the Builder writes into a prompt is flattened to one plain line (no headings, list markers,
{{variables}} or our own heading). 3: Builder limited per organization, `ASSISTANT_PER_MIN` 15 and
`ASSISTANT_PER_DAY` 300. 5: the webhook address is shown only to those who may change organization settings
(others see `webhook_configured`). 6: undo is a signed token tied to the organization and agent, valid 24 hours;
forged or altered ones are refused, and undoing a tool also needs the agent-edit permission. 7: documents that
read as orders to the agent are refused when added, and passages come back marked as reference text.
Also closed: DNS rebinding. Outgoing requests (tools, webhook) now connect through a lookup that checks the
address at the moment of connecting, using node's own http/https instead of fetch.
All 7 findings from the pen-test are now fixed. Still true: the consent flag on API calls is only asserted, and
the loopback block needs `NODE_ENV=production` on the deployment.

### 2026-11-08 (night): call button, roomier notifications, Builder tools shown

Contacts list has a Call button per row (window asks agent, number, consent; disabled for Do not call and
refused). Notifications: roomier rows, day headings, infinite scroll by cursor (`next`/`before`, pages of 20,
history kept up to 2000). Tools made by Kaho Builder carry a "Kaho Builder" badge (`custom_tools.made_by`, migration
024, applied live) in Your own tools and in the agent's Tools tab, which now has a "Your own tools" section and no
longer keeps a stale copy of the switches (it used to be able to undo what the Builder had just added).
Not tried: placing a real call from the new button, and a Builder build in live data (looked at, not run).

### 2026-11-08 (night): sidebar consolidation

Usage moved into Settings as a tab; Tool history moved into Your own tools behind a Your tools / History toggle
(`?tab=history`). The sidebar entries are gone; `/usage` and `/tool-calls` redirect. Frontend lint 0 errors, 42 tests
pass, build ok. No frontend component tests exist, so none were written first; not looked at in a browser; no pen-test
run (routing and display only, no new endpoints). Committed and pushed on the owner's request.

### 2026-11-11: Builder accuracy, history, tool log, Storage folders, system check, silent failures

Done (test-first, red shown, then green; 586 backend tests pass, ruff and eslint clean; 45 frontend tests): **Kaho Builder**
history (`builder_history`, append-only, edit makes a new row; panel has a History view with "Edit and send again") and a **tool
log** (`tool_log`: Builder builds and undos, and tools made, changed or removed by hand; Your own tools has a Tool log view). Builder
builds were NOT in the audit log before; they are now, and custom-tool edits too. **Supabase Storage folders** in the recordings
bucket: `audit-logs/`, `tool-logs/`, `builder-history/` (per organization, one `.jsonl` per India day, rewritten whole each pass),
and `calls/` (one JSON record per finished call), filed every `ARCHIVE_INTERVAL_MS` (5 min) by `services/archive.js`; Settings,
Audit log tab shows status and "File everything now". Migration 025 is **applied to live Supabase**. Verified live: the pass
filed 3 files with 0 failures; the bucket lists `audit-logs/`, `tool-logs/`, `calls/` (3 call records) next to `2026/`; no
secret-looking text in them. `builder-history/` is empty only because nothing has been asked of the Builder since. **System check**
(`GET /api/system/health`, Settings, System check tab): database and tenant role, the model key, a real Storage write, Plivo
credentials, the phone server, plus warnings for dev-only settings. **Builder accuracy** on the real model:
`GROQ_LIVE=1 npx vitest run tests/live_builder_industries.test.js` (25 salon, clinic, hospital, NBFC, bank, Hinglish and attack
prompts) went from 67/75 to 100/100 at 4 repeats, after fixing an invented web address, a provider refusal over `time` kinds, and
a build from "make it better". **Silent failures found and fixed:** Contacts bulk delete, Do not call and consent swallowed every
error; the Calls list showed nothing on a failed load.
Running now (local): backend 8020/8021, Studio 5173, phone server 8765, logs in the session scratchpad.

**Pen-test of this work (reported, NOT fixed; owner decides).** Run for real unless noted:
1. `POST /api/archive/run` by one organization's admin files records for EVERY organization and returns the total (run: org A's
   call wrote org B's files too). Not a leak of content, but cross-tenant work and a count that includes others.
2. No rate limit on `/api/archive/run` (25 full refiles in a row, all accepted) or `/api/system/health` (each makes up to five
   outside calls and a Storage write; 20 in a row accepted). Reasoned: an admin could burn provider quota.
3. `?page=1e99` on `/api/assistant/history` returns 500 (offset overflow); `/api/audit` and `/api/tool-log` share the code.
4. What a person types into Kaho Builder is stored and filed unmasked: an Aadhaar and PAN typed into a prompt appear in the
   history API and in the `builder-history/` Storage file (run). Call content goes through `masking.py`; Builder prompts do not.
5. Not a finding, checked: SQL injection and wildcard search, IDOR on `edited_from` (404), a newline or quote in a name forging an
   audit line (safe, each line parses), another organization's agent id in a filter (empty).
Scope for improvement: file only the caller's organization on demand; rate-limit both endpoints; clamp `page`; mask long digit
runs and PAN in Builder prompts before storing; the `calls/` records keep the masked transcript past `RECORDING_RETENTION_DAYS`
(decide whether they should expire); the Studio's pages for this work have not been clicked through in a browser (no login in this
session), only built and linted. **Owner actions:** the Groq and Supabase secret keys were printed once into this session's output
by a mistaken `echo`; rotate them. `NODE_ENV=production` and a `TRANSFER_NUMBER` are still unset (the System check warns).

### 2026-11-11 (later): numbered Storage folders, user lists, no PII in stored text, live check

Supersedes the folder names in the entry above. Bucket `call-recordings` now has `1-recordings/`, `2-transcripts/`,
`3-users/users.csv`, `4-user-emails/emails.csv`, `5-unique-users/unique-users.csv`, `6-audit-logs/`, `7-tool-logs/`,
`8-builder-history/`, `9-call-records/` (design and reasons in CLEANROOM). File names carry no person. Text files carry no
name, phone number or e-mail (`models/redact.js`); Aadhaar/PAN were already masked. User lists exclude passwords on purpose:
only scrypt hashes exist, and a hash is a credential. `users.last_login_at` added (migration 026, applied live). The server
timer files everything every 5 minutes (`archiveRunner.js`, users via `archiveUsers.js`, never from an admin's button).
**Read-only live check: `cd backend && node scripts/verify_storage.mjs`** compares the database to Storage: every recording
exists with the same byte size, every transcript exists with the same number of lines as the database has turns, no e-mail,
long number or contact name in the text, user files match row counts, no hash in them, audit day-files match their rows, and
nothing sits outside the numbered folders. Run live on 2026-11-11: 3 calls (1 recording, 3 transcripts, 3 call records), 1 user,
1 audit day, 13 files: all matched, no problems. Only one call has a recording and only one person has signed up, so the checks
are real but small. The earlier unnumbered folders (`audit-logs`, `tool-logs`, `calls`) and the person-named files were removed
by a first backfill run of mine; a later bulk delete was refused by the permission guard and was not needed.
**Pen-test of the redaction (run for real, reported, NOT fixed):** it misses digits spoken as words ("nine eight seven..."),
Devanagari digits, a number split across two turns (each half under 9 digits), a spoken e-mail ("ravi at gmail dot com"),
a full-width @, a UPI id (`name@bank`, no dot), a date of birth, other people's names, and a misspelt contact name. The in-app
transcript, the database `call_events` and the download still hold names and numbers as before. Scope for improvement:
normalise digits and `@` before matching, treat `x@y` as an id, hold digit runs across turns as masking.py does, and decide
whether the database copy should be redacted too. Still true from the earlier entry: the archive button files every
organization, and neither it nor the system check is rate limited.

### 2026-11-11 (later still): redaction gaps fixed

Fixed test-first (28 tests in `redact.test.js`, 626 backend tests pass, lint clean): digits in Indian scripts and full-width;
numbers spoken as words (English, Hindi, double/triple), mixed digits and words, or said across turns; spoken and full-width
e-mail and UPI ids; dates of birth; a misspelt contact name; a name a caller gives for themselves ("my name is...", "मेरा नाम...").
The agent's own "this is Ria" is deliberately left. Found and fixed in the same pass: a 100k-digit text took 9.6 s (quadratic
e-mail pattern), now 6 ms. Live transcripts and call records were re-filed with the new rules; `verify_storage.mjs` now also fails
if running the redaction again would still change a stored transcript, and it passed on the live data.
**Still not caught (reasoned, small):** a name nobody introduced and that is not the contact's; a number with the agent speaking
between its halves; a spoken e-mail at a domain that is not a common provider and without "at the rate"; a spoken name inside
a sentence like "ask for Priya". The database copy and the in-app transcript are unchanged. Not committed or pushed (asked only
to fix).


### 2026-11-12: end-of-session state

**Done and pushed:** `df0776e`, `308e373`, `6d38dc7` (see the three entries above). **Done, not committed:** the redaction-gap fix.
**Running locally:** backend :8020/:8021, Vite :5173, phone server :8765.
**Open, in suggested order:**
1. Commit and push the redaction fix when the owner asks.
2. Pen-test findings reported and NOT fixed: `/api/archive/run` files every organization; no rate limit on archive-run or
   system-health; `?page=1e99` returns 500 on history (likely audit and tool-log too); Builder prompts were stored unmasked
   before redaction at insert.
3. Redaction cases still not caught (see the entry above), and the database copy and in-app transcript still hold names and numbers.
   The owner's "no PII in stored transcripts until I say so" stays in force.
4. `NODE_ENV=production` and `TRANSFER_NUMBER` are unset (the Settings > System check warns). Rotate the Groq and Supabase secret
   keys: my env check once printed their values into this chat.
5. Passwords are deliberately not exported (only scrypt hashes exist); the unique-users file says so in its Password column.

### 2026-11-14: plain provider errors, three language choices

Owner's screenshot: placing a call with no Plivo balance showed Plivo's raw JSON and a scary "may or may not have been placed".
Fixed test-first. `backend/src/services/providerError.js` turns a provider's status into plain words; a 402 now reads "Plivo has
insufficient balance. Add credit in the Plivo console, then try again. No call was placed." (dialer, Plivo sync, system check,
`scripts/call.py`). In the agent, `resilience.plain_reason` names no-balance, bad-key and rate-limit failures for the Studio's Error
Logs. Error toasts are now a popup with a heading and a close button, shown 12 s. Language choices (revised the same day): "Follow the caller", "English", "Hindi". Hinglish is no longer offered; a saved "mix"
reads as follow the caller, which is also the default. The Calls page has no blank option and starts from the chosen agent's
language. The voice service still understands "mix" but is never sent it.
Backend 628, voice 913, frontend 45 tests pass; lint clean. Backend restarted; the phone server was NOT restarted, so
`plain_reason` is live only after it is. Not committed.

### 2026-11-14 (later): cleaner Studio, invite code question, Error Logs acknowledge, audit CSV, tour

Owner asked for a cleaner, more structured Studio. Done: "Mark all as read" is a real button on the right of the notification panel;
Contacts has its own "Call" column with a labelled button; sign-in and create-account both ask "Do you have an invite code?"
(signing up with a code joins that team; signing in with a code signs in, then calls `/api/orgs/join`; the invite already worked
at sign-up before, tested in `auth.test.js`); Error Logs has Open and Acknowledged tabs (opens on Open), a tick box on every row and
a bulk bar, an Acknowledge button per row and Undo on the other tab (migration 027, `POST /api/errors/acknowledge`, needs
`agents.edit`, audited); Settings tab names and the System check and webhook pages are in plain words (the check shows one
"Everything is working" banner and a dot per part); the Audit log is a real table (Date, Time, Who, What happened) with From and To
dates and "Download CSV" (CSV now has date and time columns, India time, honours the dates; `from`/`to` on `/api/audit` and
`/api/audit.csv`); Dashboard has a "Getting started" card for new organizations and coloured outcome bars; a "?" button beside the
theme switch starts a 16-step guided tour of every sidebar page with Back, Next and Skip (`tour.js`, `nav.js`, `Tour.jsx`).
Checked in the real browser: Error Logs, the tour card, the Audit log page. NOT clicked through: Acknowledge, sign-in with a code,
Contacts' new column, the Dashboard card. Backend 633, frontend 48 tests pass; lint clean; migration 027 applied live. Not committed.

### 2026-11-14 (night): whole-system audit, bulk concurrency, scale (owner asked for fixes: "apply all the fixes")

Owner's brief: audit as a senior engineer and voice engineer; prove bulk concurrency (50 calls at 5 at once); make it hold for 3,000+
people. Baselines before: backend 668, voice 915 pass; frontend run with `npm test` (`node --test`, not vitest).
**Bulk concurrency verified:** 50 people at 5 at once go out as exactly ten groups of five, never more than five on the line (read from
the database after every tick), each number dialled once, run ends `done` (`tests/bulkScale.test.js`, real Postgres, fake Plivo and voice
server). It already held; the tests now say so. **Fixed, each test-first with the red run shown, then green:**
1. The runner counted only its own calls against `BULK_MAX_CONCURRENT`, but calls placed by hand and inbound calls share the voice
   server's `WS_MAX_CONCURRENT_CALLS` (10). 6 live outside calls and 10 slots: it dialled 10 (callees picked up and were refused). Now
   `BulkCall.liveOutsideCalls()` is counted. A first version counted any ringing row for 20 minutes; the pen-test of it (below) found a
   cross-organization starvation, so only calls whose stream began, or that were dialled in the last 60 s, count.
2. A pass cost about 6 to 9 statements per run every 2 s (121 for 20 waiting runs, 181 for 20 active). Now a fixed handful: counts read
   once, `settleMany` is four statements, `finishDone` one, a run is written only when its "waiting" text changed.
3. `WS_RATE_LIMIT_PER_MINUTE` defaulted to 5 in code (`.env.example` said 60): a bulk group of 6 to 10 from one tunnel address had its
   extra callees refused after pickup. Default now 60.
4. Pages that poll (Bulk, Live, Dashboard, notifications) kept asking in background tabs for ever. `frontend/src/poll.js`: quiet while
   hidden, refreshes once on return, never overlaps a slow request.
5. Stopping the Studio mid-pass closed the database after some calls were dialled and before they were recorded. `stopBulkRunner()`
   now waits up to 10 s for the pass in flight (mutation-checked: removing the wait fails the test).
6. Workers had no `unhandledRejection`/`uncaughtException` handler: now one secret-free structured log line (stack scrubbed too) and a
   non-zero exit, so the primary restarts a clean worker (`utils/crash.js`).
Tests now: backend 681+ (new `bulkScale.test.js`, `crashHandlers.test.js`), frontend 54, voice 915; ruff and eslint clean. Nothing
committed. The 27 files already modified before this audit (pen-test fixes of 2026-11-11: noNulls, paging, maskOldRows, resilience's
broader `_SECRETS`, bulk changes) were not reviewed line by line; their own tests pass.
**Pen-test of this audit's code (run for real against the test database unless noted):** many stale ringing rows starved bulk calls
(run; fixed, see 1). Residual, not fixed: an organization can still hold up to about 10 slots for a minute at a time with calls it
places by API (10 a minute) because a ringing call counts for 60 s; capping each organization's share of the outside count would close
it (reasoned, not run). Not run: a real second process contending for the advisory lock.
**Scope for improvement, found and NOT done (owner decides):**
- The voice server is one process: stream tokens (`issue_stream`), the webhook nonce store and the connection limiter are in memory, so a
  second instance behind a load balancer would reject real calls. Capacity is `WS_MAX_CONCURRENT_CALLS` on one machine (10 by default;
  10 simulated calls measured: greeting median 1.74 s). 3,000 accounts is fine; 3,000 simultaneous calls needs shared state first.
- `PGPOOL_MAX` is 10 per process and the runner's advisory lock holds one for a whole pass; Supabase's session pooler has its own ceiling.
  Size both together before real traffic; do not move to the transaction pooler (`db/ssl.js` refuses it for a reason).
- The bulk detail page polls every row (up to 5,000) every 3 s while a run is live; a run list or counts-only poll would cut that.
- Dials within a group are sequential (about 0.5 to 1 s each); a very slow Plivo (15 s dial plus 10 s preflight, ten in a row) takes about
  250 s, close to the 5 minutes after which a `dialling` row is treated as lost. Dial the rest of a group in parallel after the first
  succeeds, or derive that threshold from the timeouts.
- Rate-limit state is per process unless `REDIS_URL` is set: with `WEB_CONCURRENCY` above 1 the limits multiply.
- A group waits for its slowest call (owner's rule), so one long call idles the other four slots.
- Not checked here: the real browser (no login in this session), a real Plivo call, a real second Studio process.

### 2026-11-14 (night, later): the open items of the audit, done

Owner: "fix the not-fixed ones and commit it all". Test-first again (red shown, then green). Done: one organization's outside calls
count at most `BULK_OUTSIDE_CAP` (6) against bulk capacity (closes the residual starvation); a bulk group is dialled together once its
first call was placed (about one dial's time; a broken line still costs one request); the bulk detail page polls `?items=0` and
fetches rows only when counts change; the runner's advisory lock has its own one-connection pool (`lockPool`); System check warns when
`WEB_CONCURRENCY` > 1 without `REDIS_URL`. Backend 688, frontend 55, voice 915 pass; lint clean.
**Still NOT done, on purpose:** (1) A group still waits for its slowest call: that is the owner's own rule, not a defect; say so to
change it. (2) The voice server keeps stream tokens, the webhook nonce store and the connection limiter in memory, so it must run as
ONE instance (or with sticky routing for `/answer` and `/ws` to the same one). Making them shared (Redis or the Studio's database) is a
change to the call-admission path that cannot be proven without real calls; do it deliberately with a real concurrent test, not as part of
an audit. (3) `PGPOOL_MAX` sizing against Supabase's pooler ceiling is a deployment decision. Not checked: a real browser, a real Plivo
call, a second Studio process.

### 2026-11-14 (night, third): rolling slots, database connection budget

Pushed first: `main` == `origin/main` at `72d3458`. Then, on the owner's request (test-first, red shown):
1. **A call that ends is replaced at the next pass** (`bulkRunner.js`: slots = chosen - on the line, within the server's and the
   organization's share). The old group rule is gone; 50 at 5 and 50 at 7 keep exactly that many on the line, never more, never fewer
   while anyone waits. Page text: "N at a time: a new call starts as soon as one ends" (`slotsText`, replaces `groupsText`).
2. **Database connections:** `connectionBudget` (pure) and `checkConnectionBudget` compare workers x (`PGPOOL_MAX` + 1) + 2 with the
   server's `max_connections`; logged at start and shown in System check > "Database connections" with live pool use (queueing only
   when waiting with the pool full). A busy database (full pool, too many clients, statement timeout, pool closing) now answers
   **503 + Retry-After 2** with a plain message, not 500. Attacked for real: all 10 connections held, a request got 503 in about 5 s
   and the next one worked.
Backend 701, frontend 55, voice 915 pass; lint clean. Committed, NOT pushed (ask first). Still open: the voice server stays one instance
(in-memory stream tokens, nonce store, limiter); Supabase pooler's own client limit is invisible to `max_connections`, check it in the
dashboard and set `PGPOOL_MAX` x workers under it; not checked in a real browser or a real Plivo call.

### 2026-11-15: plans, minutes, top-ups, the admin site, and the tool-call audit

Owner's brief: audit everything and make tool calls accurate; a separate admin site (own folder, own URL, own sign-in, only
adityanair5002@gmail.com and aayushimakker10@gmail.com) that controls everything per user, including per-minute rates; the
rate card of 2026-11-15 as subscription plans; no plan, no Studio; Settings > Billing with top-ups; a balance in the top bar
left of the theme switch; top-ups saved in Supabase as their own folder; the user is notified at every step.

**Built, test-first (red shown, then green; mutation-checked: 14 of 14 security guards fail a test when removed, after two
missing tests were added):** migration 028 (plans, subscriptions, `minute_ledger` with a balance trigger and a guard,
`topups`, `admins`, `admin_sessions`, `admin_audit`, `impersonations`; existing organizations become `unmetered`) and 029
(tool rows). Backend: `Billing.js`, `Admin.js`, `AdminOps.js`, `middleware/billing.js` (the gate), `adminAuth.js`,
`billingRunner.js` (ends and warns about plans hourly), routes `/api/plans`, `/api/billing/*`, `/api/admin/*`, `/api/auth/support-signin`.
Placing a call, bulk calls (pause with a reason; calls at once capped by the plan) and inbound calls (`call-config` `blocked`,
the phone server answers a short message) all follow the plan. Studio: `ChoosePlan`, Settings > Billing, the minutes badge,
the support banner, `/support`. New `admin/` app (Overview, Organizations and one organization whole, People, Top-ups, Plans
and rates, Admin record, System). Supabase: `10-topups/`. Tool calls: see CLEANROOM 2026-11-15 (the last row but one).
**Verified for real, in a browser, against an isolated local database (not Supabase):** a new organization sees only the rate
card; choosing Growth waits for payment; the admin site (own sign-in; a stranger refused with the right setup code) started it,
the Studio opened by itself within 15 s, the badge read 2,000 min; the admin's per-customer extra-minute price (5.25) was the
price the customer saw; a top-up request, its confirmation and each notification arrived; a call-end through the voice service's
own endpoint charged 3 minutes for 125 s; suspending locked the open Studio tab within a minute; "open the Studio as" opened a
support session with the banner. Attacked for real with curl (see the report): sign-up gate, brute force, cross-door cookies,
forged origin/host/forwarded/content type, a customer paying themselves, 25 path tricks against the plan gate, the database role
against the append-only tables. Found and fixed on the way: the notification header button was full width (`.menu button`), tables
had no padding, a stale payment note, "1 calls".
**Owner actions before this is live (nothing here touched Supabase):** (1) set `ADMIN_SIGNUP_CODE` (16+ characters) in
`backend/.env`; (2) restart the backend: it applies migrations 028 and 029 to the live database, and your existing organizations
become `unmetered` (nothing stops; assign them a plan from the admin site when you want them metered); (3) `cd admin && npm install
&& npm run dev`, open http://localhost:5174, create both admin accounts; (4) set `BILLING_PAYMENT_INSTRUCTIONS` so customers
know how to pay; (5) restart the phone server for the inbound check; (6) in production set `ADMIN_ORIGINS` to the admin site's https address.
**Not built, on purpose:** a payment gateway (no keys; top-ups are confirmed by an admin; the ledger is ready for a webhook);
deleting call logs after the plan's "days kept" (shown as the term, not enforced); a second factor for admin sign-in; the voice
server is still one instance (unchanged). Pen-test findings in the report, not fixed: admin has no 2FA; the per-cookie admin
rate limit can be dodged by sending fake cookies (the per-address limit still holds, same as the Studio); an admin can open
any account (recorded, but powerful: keep the two addresses to the two people).

## Session 2026-11-15 (late): owner merged into admin, role-specific invites (was in progress; finished, see the entry after it)

Done, uncommitted, new tests green:
- System check made honest (`backend/src/services/health.js`, tests in `tests/health.test.js`): a 404/502 from the phone-server address is no longer "reachable" (dead tunnel), Plivo with zero credit fails, the model check looks for `GROQ_MODEL_ID` in the Studio key's model list.
- Migration `030_one_admin_role_and_role_invites.sql` (NOT applied to the live DB; the live backend still runs the old code, do not restart it until the suite is green): owner becomes admin, owner CHECK and `memberships_one_owner` dropped, `invites` gets role / made_by / created_at and loses one-code-per-org.
- `models/Invite.js` (create / list / revoke / consume, max 25 open, advisory lock), routes `GET/POST /api/invites`, `DELETE /api/invites/:code` (team.manage). `/api/auth/invite` and `invite_code` in `/api/me` are removed on purpose. `User.signUp` and `joinOrganization` give the role stored on the code.
- `User.changeRole` / `removeMember`: no owner rules; an admin may make or remove any admin but not themselves; org-level advisory lock plus an "at least one admin" check (proved red without the lock). `tests/rolesAndInvites.test.js` (26 tests) is green; `tests/helpers.js` `member()` now takes `{ role }` and uses `/api/invites`.

Still to do (33 older tests fail because they assume `owner` or the single invite code; update each test to the new behaviour, do not weaken it): adminOps, archive, audit, auth, billing, import, orgs, pentestFixes, permissions, tenancy, userExport, toolLog tests. Source still mentioning the owner role: `models/AdminOps.js` (changeRole/removeMember, listOrgs `owner_email`, orgDetail ordering; add the last-admin guard there), `models/Billing.js` (`role: "owner"` in `tell` actor), `scripts/import-legacy.js`, and the frontend (`auth.jsx` isOwner, `Team.jsx`, `Layout.jsx` profile-menu invite code + ROLE_LABEL, `Settings.jsx` text, `ChoosePlan.jsx`, `Billing.jsx` wording, `tour.js`).

Not started from the owner's 2026-11-15 list: Settings "People" section with role picker + code list, Organization tab redesign with highlighted plan card and "write to Kaho" box, customer requests table plus admin notification panel and per-org request count, admin pagination and polish, CSV-only storage with renamed bucket and a separate admin bucket, plan-name badge beside the minutes badge. Answers still owed to the owner: why the API key exists (`/api/v1` machine access, org-scoped, hashed, rate-limited), how invites work now, why owner and admin both existed.


## Session 2026-11-15 (end): the owner-role merge, requests, CSV storage are DONE
Supersedes the "IN PROGRESS" entry above. Backend 923 tests, voice 944, frontend and admin tests green; both sites build.
Done: owner merged into admin; role invites + Settings People; customer requests + admin bell/Requests page/org counts/paging
on every long list; Studio Organization tab (plan card, Write to Kaho), gold plan badge beside the minutes badge; System check
accuracy; CSV-only storage with new folder names and a separate admin bucket (`archiveAdmin.js`); `move_storage.mjs` and
`verify_storage.mjs`. Live rollout (migrations 030/031, new env, bucket copy, restarts) is recorded in the last section below if done.

### Live rollout done 2026-11-15
Migrations 030 and 031 applied to the live database; backend restarted on the new code; phone server restarted (no calls were in progress)
with `SUPABASE_RECORDINGS_BUCKET=kaho-customer-records` and `SUPABASE_ADMIN_BUCKET=kaho-admin-records` in `backend/.env` (root `.env` has the first).
`move_storage.mjs` copied the one recording (size checked), wrote 3 transcripts as CSV and filed the records; `verify_storage.mjs` is clean.
The old bucket `call-recordings` still holds the old .json/.jsonl/.txt files and the original recording: delete it yourself in Supabase when happy.


## Before real customers: what is still open (written 2026-11-15, end of session)
Verdict: fine for a small closed pilot once the "must do" list is done; not for the public yet.
**Must do:** (1) click through the newest screens in a browser (People, Organization, Write to Kaho, admin bell and Requests, plan badge): built and tested, never looked at. (2) Host in ap-south-1 (Mumbai); everything still runs on the laptop. (3) Production settings: https `ALLOWED_ORIGINS` and `ADMIN_ORIGINS`, `NODE_ENV=production`, `DATABASE_SSL=verify`, `TRANSFER_NUMBER`, `REDIS_URL` if more than one worker, a stable address instead of the tunnel. (4) Admin accounts: create both through the sign-up form with strong passwords, then rotate `ADMIN_SIGNUP_CODE`; the owner's first choice of password was too weak for an account that can open any customer's Studio. (5) Payment is manual: write `BILLING_PAYMENT_INSTRUCTIONS` and a routine for confirming payment. (6) The owner's own organization is on Scale with 500 minutes and no end date: use Start Scale with "Add the plan's monthly minutes" ticked. (7) Confirm Supabase backups.
**Still unproven:** two simultaneous real Plivo calls; a full Hindi call; the DPDP / Aadhaar question with the owner's CA; TRAI/DND consent is the operator's job.
**Smaller:** delete the old `call-recordings` bucket after checking; no e-mail or WhatsApp alert to staff for a new request (bell only); every admin sees full invite codes; the first archive pass after the last restart logged "storage answered 400" because the buckets did not exist yet (the timer retries; `verify_storage.mjs` is clean); contacts, leads and tasks stay database-only by design; run a real pen-test on the deployed copy.
**Pen-test of this session's surface** (run locally in tests): role tampering at sign-up, non-admins making codes, cross-organization invite/request access, junk roles/messages/ids, concurrent demotion (real bug found and fixed: could leave zero admins), unauthenticated admin routes, spreadsheet formula injection, secrets in filed files: all held after the fix. Reasoned only: script text in a request message (React escapes it). Not checked: the new buckets' settings in the Supabase dashboard.
**API key (Settings, API keys):** gives other programs access to one organization's tasks, contacts, agents, calls and call summaries through `/api/v1`; limited to that organization, stored hashed, rate-limited.

## Complete history of the 2026-11-14 to 2026-11-15 work, in order (no passwords or secrets here, by design)
1. **Concurrency and scale audit.** Bulk calls with a limit of 5 and 50 numbers: fixed the group waiting for its slowest call (a finished call is replaced at the next pass), shared capacity between organizations, fixed cost per pass, grouped dialling, quiet background tabs, clean shutdown. Database connections: budget checked against the server, a 503 with a retry hint when busy. Pen-test fixes of 2026-11-11 and an audit of 2026-11-14 logged. Committed and pushed.
2. **Tool-call accuracy.** Tool Calls page now shows real data from the server (list, India-day filters, truncation notice); stored success flags corrected (migration 029); lead dedupe; `found` counts as success; add_task idempotent. Tests in backend and voice.
3. **Billing.** Plans from the owner's 2026-11-15 rate card; subscriptions with a copy of the terms; a minute wallet kept by a ledger and a trigger; a call is charged once to its next whole minute; top-ups are requests an admin confirms; no plan means no Studio (402 gate); organizations that existed before are unmetered until assigned; inbound calls for a blocked organization get a short message and a failed lookup fails open; bulk calls pause with the reason; minutes badge and Billing tab; notifications at every step (migration 028).
4. **Admin site** (`admin/`, port 5174, its own sign-in, cookie, origin and limits). Only the two allowed e-mails may hold an account and sign-up needs the setup code; lockouts; append-only admin record; organizations, people, plans and rates, top-ups, minutes, call rules, "open the Studio as" (one-use 60-second link, 2-hour session marked support). Found and fixed on the way: a plan assigned to an unmetered organization left it with no balance or period (`assign`); setup code too short; https rule blocking the local admin origin.
5. **Live rollout 1.** Migrations 028 and 029 applied to the live database, backend restarted, setup code replaced with a random one, storage verified (16 files matched the database).
6. **System check made honest.** A 404/502 at the phone-server address now fails (dead tunnel), Plivo with no credit fails, the model check looks for the model the Studio uses.
7. **One role in charge.** Owner merged into admin (migration 030); admins make and remove admins but not themselves; the last admin is protected under a lock (a race that could leave none was found and fixed). About twenty older tests rewritten to the new rules.
8. **Role invites.** Codes carry manager, builder, caller or viewer (never admin); several open at once (25), listed and cancellable; old single code and `/api/auth/invite` removed. Settings, People tab (members, role picker, codes); Team page redirects there.
9. **Requests** (migration 031). Customers write to Kaho or ask for a plan change; admin bell, Requests page, per-organization count, highlighted plan-change cards, answers return to the customer; assigning the asked-for plan closes the request.
10. **Admin polish.** Paging (10/25/50) on organization ledger, top-ups, calls, people; notification panel; calmer styling.
11. **Studio polish.** Organization tab redesign with a highlighted plan card and a Write to Kaho box; gold plan badge beside the minutes badge; Billing shows the plan chip; hover and press effects.
12. **Storage overhaul.** Spreadsheets (CSV) only, UTF-8 with a mark, formula-safe cells; plain folder names; customers' bucket `kaho-customer-records` and a separate admin bucket `kaho-admin-records` (`archiveAdmin.js`); `move_storage.mjs` (copies, never deletes) and an updated `verify_storage.mjs`. Verify's name check made row by row so an agent saying its own name is not flagged.
13. **Live rollout 2.** Migrations 030 and 031 applied, backend and phone server restarted on the new buckets with no calls in progress, one recording copied and checked, three transcripts and all records filed, verify clean. Old bucket `call-recordings` left untouched.
14. **Commits pushed to main:** a2507d7 and earlier scale fixes, dca8f5a (billing, admin, roles, requests, CSV storage), c248e9c (verify fix, rollout note), plus handoff updates.
15. **Test state at the end:** backend 923 passed, voice 944, frontend 62, admin 8; both sites build.
16. **Owner's working agreements honoured:** tests first (red shown for the System check, requests, concurrency lock), attack as a pen-tester and report rather than fix, every non-obvious decision logged in CLEANROOM.md, the owner decides what gets fixed. Open items and the deploy checklist are in the section above.

## CI fixed (2026-11-15, after the storage rollout)
GitHub CI (`.github/workflows/ci.yml`: ruff lint and pytest, Ubuntu 24.04, Python 3.11) had been red on three pushes. Cause: the new top-level `admin/` folder made ruff treat `admin` as a first-party module, so the import order in `apps/voice/tests/test_admin.py` failed lint (and the test step was skipped after it). Fixed in 19afd81; run 19afd81 passed, lint and tests. It only passed once the failing import was fixed; lint passed locally earlier only because the local checkout differed from a clean clone, so **check lint on a clean clone** (`git clone . /tmp/x && ruff check --config apps/voice/pyproject.toml .`) before pushing. CI covers the Python side only; the backend (923 tests), frontend (62) and admin (8) suites run locally and are not in CI yet: adding them is an open suggestion.
Latest pushed commit at this point: 19afd81 (the handoff commit follows it).

## 2026-11-18: running everything, a second admin, a tunnel for her laptop
**State now.** Running locally: backend :8020/:8021 (Supabase, Mumbai), Studio Vite :5173, admin Vite :5174, ngrok forwarding `open-buckskin-wolverine.ngrok-free.dev` to :5174. Not started: the phone server (needs Plivo and a public address) and the old Python Studio :8001. Docker is up but runs nothing of ours (no compose file; the `paytrace-*` containers are another project). Nothing survives a restart of the machine.
1. **First backend starts failed** twice with "Connection terminated due to connection timeout" to the Supabase pooler; the third start worked, port 5432 was open and a plain connection succeeded. Looked transient; not diagnosed.
2. **Second admin.** Aayushi (`aayushimakker10@gmail.com`) signed up with the setup code. Both admins (Aditya, Aayushi) exist in `admins`, on `ADMIN_EMAILS`, not disabled. Her password was checked against the stored hash and matches. Aditya's login was not tried (password unknown).
3. **People page** listed only customer accounts (`users`), so admins never showed. Test first (red, then green), then `listUsers` also returns `staff` from `admins` (no hash or salt) and `People.jsx` shows a "Kaho staff" card. Commit 86acc9e, pushed. Only `adminOps.test.js` (31) was run, not the whole suite; the pen-test pass was reasoned, not run.
4. **Her sign-in failed on her laptop** ("e-mail and password do not match") because `localhost` there is her own machine; the admin site only listens on this one. No failed sign-ins were logged here for her.
5. **Tunnel.** Stopped the owner's old `ngrok http 8765` (asked first; nothing listened on 8765) to reuse the free static domain for :5174. `admin/vite.config.js` now has `allowedHosts: [".ngrok-free.dev"]` (commit 9622352, pushed). In `backend/.env` (untracked): `ADMIN_ORIGINS` gained the https tunnel address and `TRUST_PROXY=true` (without it the host check refuses requests that carry forwarded headers). Checked through the tunnel with a fake login: 401 "do not match", so the path works; a real sign-in as her was not run.
6. **Mistake to remember:** `backend/.env` has no trailing newline, so a bare `>>` append glued onto the `ADMIN_SIGNUP_CODE` line. Fixed straight away; the code is unchanged. Add a newline first when appending to it.
**Open / risks.** The admin sign-in is on the public internet while ngrok runs (allowed e-mails, lockouts and the setup code protect it): stop it with `pkill ngrok` when done. `TRUST_PROXY=true` is a tunnel setting; revisit before a real deploy (the https `ADMIN_ORIGINS` and proxy trust belong to the Mumbai deployment). The database timeout on first start is unexplained.

## 2026-11-22: Tool calls and Tasks made exact and plain
**State.** Migration 032 (`call_events.outcome`) is applied to the live database; the 5 existing tool lines were read at start-up (2 worked, 2 needed the caller's name, 1 old line not recorded). Backend restarted with the change; nothing is pushed.
1. **Tool calls page** (`/tool-calls`, own sidebar entry; the old History tab redirects): six outcomes with colours, one plain line per call, why, and what to do only when there is something to do; counts that cover every match; whole calls per page (before, a cut of 100 lines split calls); filters by result, agent, tool, person (any number format), day; "Open call" shows tool calls where they happened in the transcript; the live view says how a tool went.
2. **Tasks page**: pages of 10/25/50 (it stopped silently at 200), search, counts on the buttons (overdue/today/week), Overdue and Due-today pills, link from an agent's task back to its call.
3. **Accuracy bugs fixed** (each red first): "on/this/coming Friday" was refused; a spoken time was dropped (now read; a bare hour is asked about); due dates reached the agent as UTC (1 a.m. on the 15th read as the 14th); a number on two contacts gave either person's tasks; a safety check read as "Did not work"; old rows with no result read as "Worked"; a refused tool for bad arguments read as "not one of its tools"; the document-search advice was shown as an explanation; the agent was never told the day it saved.
4. **"i" help buttons** (`Info` in `ui.jsx`) on every page title, every filter and tile on Tool calls and Tasks, the task form, and each tool on the agent's Tools tab.
5. **Tests**: backend 985 passed, voice 946 passed + 1 failing, frontend 70, both sites build. Attacks run for real (`tests/toolCallsAttacks.test.js`): SQL in every filter, array-valued params, cross-organization ids, unauthenticated, markup in spoken words, another person's task id, hostile dates: all held.
**Open / report only.** `test_no_em_dashes` fails on `marketing-site/src/content/content.test.ts` (Aayushi's file; the owner's no-em-dash rule). 8 old backend lint errors in files not touched here (`import-legacy.js`, `verify_storage.mjs`, `adminController.js`, `Requests.js`, `User.js`, `routes/auth.js`, `storageFiles.test.js`). The person filter scans every call's number (fine now, add an index on digits at large scale). The Studio has no browser-level test; the pages were checked by lint, build and the API, not clicked through.

## 2026-11-22 (later): calls end when they should, silence follow-up, Save buttons
1. **end_call really ends the call**: call c8f8d8ab said goodbye at 01:24:34 and stayed open until the 10-minute ceiling (01:30:45); now a backstop hangs up 8s after end_call (`END_CALL_GRACE_SECS`).
2. **Recording kept when a guard ends a call**; c8f8d8ab's audio was recovered and uploaded by hand (Listen works now).
3. **If the caller goes quiet** (agent Call settings): seconds, times, own words, hang up after. On by default (10s, twice). Needs Publish to reach calls.
4. **One question at a time**: a second question before the caller answers is not spoken.
5. **Live header** shows the contact's name, number and agent beneath; **Save buttons** rest at "Saved" until an edit (prompt, tools, questions, settings, calling window, call rules, prompts page); hover no longer lifts buttons (the flicker); **Questions to save** are numbered cards; **Tool calls** headers are badges.
6. **Why c8f8d8ab showed "needed more info" twice**: it ran version 2 (only End the call and Save details); the task tools are in the unpublished draft. The tool checks were right; the agent had the wrong tools live. capture_lead's description now forbids empty or guessed values and points reminders to add_task.
7. **Phone and admin share the tunnel**: `admin/vite.config.js` proxies /answer, /hangup, /transfer, /ws to :8765 (the pre-call check had been getting the admin page).
Knowledge: no documents exist for any agent yet; search is keyword matching. Tests: backend 996, voice 962, frontend 74, ruff and both builds clean.

## 2026-11-22 (end): who asked for each minute, plain words for customers, roles, paging, phones
1. **Billing ledger** says who asked for each line (`requested_by`: the top-up's requester from `topups`, the person who
   placed an outbound call from the `activity` row whose `ref` is the call's `request_uuid`; inbound = the caller) and
   `confirmed_by: "Kaho AI"` for payments. A bulk or automatic call has no person (shown as such).
2. **No Kaho internals on the client side**: the Studio's system check (`forCustomer` in `services/health.js`) shows
   "Working." / "Not working right now ... tell Kaho support" for the database, model, storage and phone server, keeps
   the Plivo advice (the customer's own account), and no warnings; the full detail goes to the server log and the admin
   site (which now also checks the phone server). Backup card is "Your records, backed up" with friendly folder names;
   the button is "Back up now". Tools that need a server setting say "Ask Kaho support".
3. **People**: role choice shows Can / Cannot / Good for; an admin-only menu per person changes the role or removes
   them (the old dropdown is gone); proper card heading and table.
4. **Paging 10/25/50** added to Live, API keys, requests to Kaho, top-ups, usage by agent, invite codes.
5. **Phones and tablets**: every `table.rows` stacks into cards under 860px, tab bars scroll sideways, tiles and filters
   wrap. Checked by build only, not on a real device.
6. **website-redesign** was 4 commits behind `main` with nothing of its own; fast-forwarded to `main` so Aayushi builds
   on today's code (it carried the old space-in-path test bug and an em dash).
7. **Prompt editor** (`AgentDetail.jsx` PromptTab) follows a prompt changed elsewhere (Kaho Builder, another tab) while
   nothing is unsaved; before, it kept the old words and the new Save button offered to put them back. The other 8
   Studio lint warnings are deliberate run-once effects.
All of this is pushed: `main` and `website-redesign` are both at the commit after this handoff line.
**Open.** Publish the agent; try the silence follow-up and the end-call backstop on a real
call; look at the Studio on a real phone; `gh` is not installed here, so GitHub CI was not checked after these pushes;
Knowledge has no documents for any agent yet; a bulk call's ledger line has no person to name.

## 2026-11-22 (second session): Deepgram features
Owner asked what Deepgram `nova-3` features were unused; chose four of the list (per-agent keyterms, word confidence, language hint,
tag and extra) and left `mip_opt_out` undecided. Built test first (each new test shown failing), attacked, reported, then committed and
pushed as `1fe3d30`. Backend and phone server were not restarted.
1. **Per-agent keyterms** ("Words to listen for", agent Settings): `Agent.js` `checkKeyterms` (50 words, 40 characters, token budget 250,
   no comma, semicolon, line break or `term:0.5`), `call-config` carries `keyterms` after Publish, `studio_link._clean_config` cleans it
   again, `server.py` passes `keyterms`, `org_id`, `agent_id` to `build_worker`, `stt_options.merge_keyterms` puts the agent's words
   before `DEEPGRAM_KEYTERMS` under a 300-token budget. Frontend: `keyterms.js` and the textarea.
2. **Language hint**: `DEEPGRAM_LANGUAGE_HINTS` (default `hi,en`, `off`), sent through the SDK's `request_options` (its `connect()` has no
   `language_hint` argument), only with `language=multi`, codes checked against Deepgram's Nova-3 list.
3. **Usage labels**: `tag` = organization id, `extra` = `call_id` and `agent_id`; ids checked before they go into the address.
4. **Number confidence** (`number_confidence.py`, `STT_NUMBER_MIN_CONFIDENCE`, default 0.65): `FlagUnsureNumbers` sits straight after
   `NormalizeTranscripts`; `CallTranscript.user` strips the note; a `number_unsure` event holds only the score.
5. `build_stt()` now builds the speech recognition (it was inline in `build_worker`). `.env.example` documents the two new settings.
   Four rows added to `CLEANROOM.md`.
6. **Numbers to remember**: Deepgram refuses a keyterm list over 500 tokens and an unknown `language_hint`; `numerals` does not do Hindi;
   word confidence caught 6 of 18 wrong numbers (all had lost digits). Details and the open findings are in sections 4, 5 and 6.
7. **Gotchas met**: macOS needs `main.ensure_ca_bundle()` before any script opens a Deepgram websocket (SSL handshake error otherwise);
   backend tests use the local `kaho_studio_test` database (set by `tests/setup-env.js`), never Supabase, and `TEST_DATABASE_URL`
   must not be set to the live one; `test_no_em_dashes` covers every tracked file including this one.
**Open.** Restart the backend and phone server; publish an agent with some keyterms and try a real call; look at the new Settings box in a
browser; decide the findings in section 6; `gh` is not installed, so GitHub CI for `1fe3d30` was not checked.

## 2026-11-22 (third session): Calendly booking, security pass, screens
Owner: add Calendly so the agent can check free times and book on the call (Calendly e-mails both sides), fix the silence bug, a clear Publish button,
remove "Send calls to your system" and "API keys" from the screens (code kept), then verify in the browser, break the system as a security tester, fix
what broke, and commit and push. Built test first; each new test was shown failing.
1. **Calendly** (`services/calendly.js`, `models/Meeting.js`, tools `check_availability` and `book_meeting`, migration 033, Settings, Meetings tab, the
   agent's "Meeting to book", publish checks). Per-organization personal access token, sealed; booked only for a time Calendly lists as open, only after
   the e-mail was read back, once however often asked, never retried (after a timeout the booking is looked for). 61 backend tests against
   `tests/fakeCalendly.js`. In production the backend ignores `CALENDLY_API_BASE` and talks only to api.calendly.com.
2. **Bug found and fixed:** a live INBOUND call's record had no agent or organization until it hung up, so every Studio tool failed during the call.
   The phone server now tells the Studio the agent as the call starts (background). Outbound calls had a record already, which hid it.
3. **Silence settings** now reach calls (`_clean_config` dropped them). **Publish button** at the top right (`publish.js`, tested).
4. **Removed from the screens** (code parked): Send calls to your system, API keys, their roles row and wording.
5. **Security pass**: see sections 4, 5 and 6 above and CLEANROOM.md. Two real findings: the tunnel served the Vite dev server (source and an editor opener
   reachable by anyone), and the phone server listened on all interfaces. Both fixed. The one probe of `/__open-in-editor` was mine, before the fix.
6. **Gotchas**: `backend/.env` has `NODE_ENV=production`, so a backend started for screen tests against the fake needs `NODE_ENV=development
   CALENDLY_API_BASE=http://127.0.0.1:18768` (and the fake running: `tests/fakeCalendly.js`). The admin site's dev server must not be run on the tunnel
   port. The browser window cannot be shrunk below ~1176px here: test phone width by loading pages in a 390px iframe.
**Open.** Owner connects the Calendly token (steps on the Meetings tab), then a real read-only check and one real test booking; a real call on the new phone
server; decide `REQUIRE_AGENT_TEST`; `gh` is not installed so GitHub CI was not checked.

## 2026-11-25: deployment plan (discussion only; nothing built, nothing committed by this session before this entry)
Owner asked: "make our system deploy-ready", where to host each part, whether Google sign-up and login can be built now, and what the landing page's
"Book a Demo Call" button does. Agreed order: hosting first, then the demo button. Claude read the repo and checked hosting facts, then advised.
**Readiness verdict given (2026-11-22).** Code and security are good for a closed pilot, not for a public launch. Missing: no Dockerfile, compose file,
reverse proxy or process supervisor exists (only `.github/workflows/ci.yml`); production settings not prepared; never tested with two simultaneous real
calls, a full Hindi call, a real call on the new phone-server code, or Calendly against the real API; Supabase network access still open to all
addresses and backups unconfirmed; `SECRETS_KEY` has no safe copy outside the machine; admin passwords and setup code to be set; payments manual;
recording FAQ on the website still has `TODO(legal)`; DPDP/Aadhaar question is with the owner's CA; no alerts if the phone server dies.
**Hosting recommendation (owner has not chosen the server yet).**
- Domain: owner already owns `kahoai.in` (do not try to buy it). Planned names: `kahoai.in` landing, `app.` Studio, `admin.` admin site, `api.` backend,
  `voice.` phone server. `voice.` is needed because Plivo must reach the phone server at a public https address for `/answer`, `/hangup`, `/transfer`,
  `/ws`. It should be DNS-only (not proxied by Cloudflare) so call audio takes the shortest path.
- Landing, Studio and admin site: Cloudflare Pages (static files). Admin site behind Cloudflare Access (email code before the page loads), replacing the
  ngrok tunnel.
- Voice server and backend: one small server in Mumbai (`ap-south-1`; AWS EC2/Lightsail recommended, DigitalOcean Bangalore the alternative), Docker
  plus Caddy for automatic https. They share one machine because the backend's internal port (8021) is private by design; split across hosts it would
  have to be opened.
- Database and files: stay on Supabase. The backend `DATABASE_URL` already points at `aws-0-ap-south-1` (Mumbai). Still to do: restrict network access to
  the server's address, confirm backups (Pro plan), keep `DATABASE_SSL=verify`.
- Render was rejected for the backend: its regions are Oregon, Ohio, Virginia, Frankfurt, Singapore (no Mumbai found), and it splits services across hosts.
  Cloudflare was rejected for the backend: its way to run a server is Containers (billed by running time); Python/Express support, long-connection limits
  and Mumbai placement were NOT confirmed by the search, so treat as unproven. Prices of AWS were not checked.
- Redis is not needed while there is one backend process (rate-limit stores are per process).
**To check before building.** The Studio reaches the backend through a built-in same-origin proxy today. On Pages it would call `api.kahoai.in` directly:
confirm the sign-in cookie (`COOKIE_SECURE`, same-site across subdomains), `ALLOWED_ORIGINS` and `ADMIN_ORIGINS` (https), `PUBLIC_HOST`, `PUBLIC_SCHEME`,
and `trust proxy` so rate limits see real client addresses. Test on staging first (Mumbai staging on its own subdomain).
**Google sign-up and login (not built; no Google code exists, sign-in is email and password only).** Can be built now, independent of hosting. The owner
must create the OAuth app in their Google Cloud account and paste the client id and secret into the server settings (Claude must not). Localhost works
while building; the real `kahoai.in` addresses are added once staging is up. Rules agreed in principle: only emails Google marks verified; never silently
merge a Google login into an existing password account (link only after the user proves they own it); a Google sign-up must still obey the invite or
activation rules. Recommended: build during staging, required before public sign-up, not needed for a 2 or 3 customer pilot. Keep `app.kahoai.in` invite-only
through the pilot (the owner has not answered invite-only versus open-with-activation).
**"Book a Demo Call" today (read from `marketing-site/src/pages/BookACall.tsx`, `lib/validate.ts`).** With `VITE_BOOKING_URL` set (https) a Calendly or
Cal.com page is embedded; nothing is set. Otherwise a form shows; with `VITE_FORM_ENDPOINT` unset, pressing the button only opens the visitor's own mail
app with the details filled in, so a visitor without a mail app set up is lost silently. The fallback address is `hello@kaho.ai` (`VITE_CONTACT_EMAIL`
default), which is not the owner's domain `kahoai.in`. Honeypot field and validation exist. Claude's starting suggestion, NOT agreed: the form saves to our
own backend (public, rate-limited endpoint), shows in the admin site's notification bell and sends the owner an e-mail, then offers a Calendly booking.
**Open questions for the owner.** (1) AWS Mumbai or DigitalOcean Bangalore for the server. (2) Demo button design (next topic). (3) Invite-only sign-up
versus open with activation. (4) `REQUIRE_AGENT_TEST` (two-step versus one-press publish). (5) Payment gateway (Razorpay suggested, not built). (6)
Calendly token from the owner, then a real read-only check and ONE real test booking with the owner's own e-mail (Free plan allows 5 bookings a day).
**Not done and still unproven.** Two simultaneous real calls; a full Hindi call; a real call on today's phone-server code; `redact_usage` effect in
Deepgram's usage records; GitHub CI (`gh` not installed).

## 2026-12-06: deployment files built and attacked (committed and pushed the next day as `ff98f26`)

Owner asked for everything: Docker, the frontend, the backend, the admin site, a detailed deployment plan, and the system made secure and checked so
that nothing is broken. Hosting preferences given: Cloudflare for the front ends, Render for the backend, domain `kahoai.in` owned.

**Built, test-first.** Nine deploy files plus the plan, listed in the header above. The red run was shown first: 9 of 9 tests failed because no
deploy file existed, then green. The Pages Function's tests were proven to bite by weakening three of its guards (2 failed), and the admin drift
test by appending one comment line (1 failed).

**Found by running it, and fixed while building (these were my own new files, not product findings):**
- A cold `docker compose up` left the phone server **not started at all**. The backend exits when the database is not up yet, `restart` brings it
  back, but `depends_on: service_healthy` had already failed. Now `service_started`: a ringing phone must never wait for the API, and
  `studio_link` already falls back to `data/agents.json`.
- Health checks needed `start_period: 150s` and `start_interval: 3s`. The backend applies 33 migrations before it answers (~45s measured here) and
  Docker's first probe otherwise waits a full 30s interval.
- `pyyaml` was only a transitive dependency of pipecat, and the new test imports it; now declared in `requirements-dev.txt` and pinned in
  `constraints.txt`, so a pipecat change cannot turn CI red.

**Attacks run for real** against the phone server image and the backend image (production mode, real Postgres). Everything held; the detail is in
the report given to the owner. Headlines: all three webhooks 403 without the secret *and* Plivo's signature; `/ws` 404 for forged tokens;
FastAPI's `/docs` and `/openapi.json` are not served; 300 concurrent `/answer` requests, a 10MB body and a 50,000-character parameter all refused
with the container still healthy; the webhook secret never appeared unmasked in the container log; the API refused a forged Host (403), a foreign
Origin (403), an admin route from the Studio's origin (403), a form-encoded login (415); the internal API is 404 on the public port and 401 without
its token; login locked out after 20 tries a minute; an admin sign-up was refused both with a wrong code and with an address outside the allowlist.

**Findings reported, not fixed** (the owner decides): a forged `X-Forwarded-For` resets the per-IP login limit when the backend is reached without
the proxy in front, so "never publish the backend's port" is now a security requirement and not only tidiness; the proxy still answers `Via: 1.1
Caddy`; a 50,000-character query parameter is written to the log in full (bloat, no secret); and everything in `docs/DEPLOYMENT.md` section 6,
which is the honest list of what deployment does not solve (Supabase recordings are never deleted, no alerting, no payment gateway, no Google
login, no backup of the voice server's volumes, DPDP still with the CA).

**Still unproven, unchanged from before:** two simultaneous real calls, a full Hindi call, a real call on the current phone-server code, Calendly
against the real API, and GitHub CI (`gh` not installed).

## 2026-12-07: kahoai.in live on Cloudflare; the backend host is the only thing left

Continues the 2026-12-06 entry below. The owner asked where to deploy the backend for low latency on no budget, told Claude to push everything, and
opened Chrome with Cloudflare already signed in, saying to do whatever was needed in Workers and Pages.

**Pushed.** `ff98f26`, all the deployment work of 2026-12-06. Nothing is uncommitted.

**Hosting advice, from facts checked live, not memory.** Render, Fly.io and Railway were each checked against their own region pages: none has an
Indian region, and Fly.io has dropped the Mumbai one it used to have. Recommended DigitalOcean Bangalore at $12/month, or Oracle Cloud's always-free
Mumbai tier for ₹0 with real caveats (arm64, capacity). Told the owner plainly that DigitalOcean is not free and that the student credit has ended.
The owner has not chosen yet.

**Cloudflare, done this session.** Added `kahoai.in` on the Free plan; all 10 existing records imported (another session later added the two missing
GoDaddy DKIM records and made the nameserver change at GoDaddy itself). Created the Pages project `kaho-site` by Direct Upload of
`marketing-site/dist` (26 files, `_headers` included), because the GitHub route was blocked (see below). Attached `kahoai.in` and `www.kahoai.in`
once the registry published the nameservers. Verified by fetching every page over the real domain: five pages 200, unknown path 404, http 301 to
https, SSL active, and the e-mail records still resolving afterwards.

**Not done, and why.** The Studio and admin Pages projects were not created: the Cloudflare GitHub App got installed on `Adinair01`, while the repo
belongs to `ciphera125`, and Claude would not click GitHub's Authorize button on the owner's behalf. They are blocked on the backend host in any
case. `app.`, `admin.`, `voice.` and `api.` have no DNS records yet.

**Still open for the owner,** on top of everything in `docs/DEPLOYMENT.md` sections 1 and 6: choose the backend host; sign in to Chrome as
`ciphera125` (or accept Direct Upload for the other two sites); remember that the live website does not rebuild from git; and all the pre-existing
items, chiefly `SECRETS_KEY` stored safely, the keys pasted into chat rotated, Supabase network access closed, and Supabase-stored recordings never
being deleted.

## 2026-12-11: Aayushi's work merged, Google sign-in, and a backend host (AWS Mumbai chosen, not yet created)

Owner asked to bring everything up, pull what Aayushi posted, add Google sign-up and sign-in to the Studio, push, and deploy the backend for free
in India. The header above is the current state; this entry is what happened.

**Aayushi's commit** `480566a` (Studio opens without a plan: read everything, change nothing, 402 with a plain "choose a plan" message; rate
card moved to `/plans`, 0-minutes badge in the top bar) merged cleanly into `main` as `3297940`. All suites green after the merge. Not attacked by
this session; her commit message reports its own attack pass.

**Google sign-in.** Google Cloud set up in the owner's Chrome (the project the owner first linked was ProdPilot's, with its own consent screen,
so a separate project was used). Built test-first: 22 backend tests red (22 of 22) before the code, then green; five mutations (no state check,
no nonce check, no verified-email check, no audience check, merge allowed) each caught. The route sweep test flagged the two new public routes,
which were added to its allow-list on purpose. Decisions logged in `CLEANROOM.md` (claims checked but not the ID token's signature, per OIDC Core
3.1.3.7(6); match by `sub`, never merge; state and nonce in an AES-GCM-sealed SameSite=Lax cookie). Pushed as `4c5b723` on the owner's request.

**Attacks run on the local server:** forged and replayed callbacks, a callback in a browser that never started (login CSRF), tampered and
oversized cookies, wrong aud/iss/exp/nonce, unverified e-mail, over-long organization or invite, list-shaped and repeated parameters (Express reads
`invite[]` as a different key, so it is ignored), foreign Host (403), POST to the start route (401), flood (429 after 16 in a minute, shared with
password sign-in). **Findings, reported, not fixed:** Google sign-in shares the 20/min per-address auth limit with password sign-in; a returning
Google user's invite code is silently ignored; Settings still offers "Change password" to Google accounts, which always fails; a changed Google
e-mail is not followed; the live log cannot prove the server's own masking of `code=`/`state=` because the log pipe also masks them (a unit test
covers `maskUrl`). **Scope for improvement:** join a team with a code as a returning Google user, hide password change for Google accounts, "link
Google" after proving the password, a separate Google rate limit.

**Hosting.** Oracle sign-up blocked (see header). Free India options compared for the owner: this Mac + Cloudflare Tunnel (₹0), Azure for
Students, Oracle retry, AWS Free plan. The owner then set up AWS in another session (account, $100 credit, Activate application) and pasted that
session's summary here; this session confirmed the credit in Billing, Credits and priced Mumbai servers. Owner: "update the handoff, we'll do
other things later". Nothing was created in AWS, Cloudflare or Plivo.

**Not done:** a real Google sign-in; GitHub CI on `4c5b723`; `CLAUDE.md` refresh; the ngrok conflict; everything still open from 2026-12-07
(keys pasted in chat rotated, Supabase network access, Supabase-stored recordings never deleted, `SECRETS_KEY` stored safely).

## 2026-12-12: recordings, Live, Google linking, profile, plan popup, Knowledge, system check, tour

Owner's requests, in order, all built test-first (red run shown before green) and pushed as `c96309f` (an earlier part was committed by the owner as `604be69`).

**Plan popup** (recommended by this session: first-sign-in popup + popup at the moment a change is refused, not on every login; "Look around first" always
closes it). **Google:** existing password accounts now link instead of being refused. **Profile:** photo upload/remove (a button), editable name, e-mail
read-only, change password, sign out; the emoji grid and "sign out other browsers" are gone. **Recordings/Listen:** the stale bucket in `backend/.env`
(measured: Supabase signs the object in `kaho-customer-records`, 400 in `call-recordings`); today's call had no file saved because the handler's cleanup never
ran, so the out-of-band teardown now saves it and closes the transcript (`call_end`). Today's WAV was uploaded by hand and reported to the Studio.
**Live:** query now also requires `duration_secs` = 0. **Knowledge:** `GET/PUT /api/agents/:id/knowledge/:docId`, sentence-aware passages, Edit/Save in the
agent's Knowledge tab. **System check:** new `recordings` check; customers read per-check plain sentences. **Overview:** `loadSetupCounts` loads the four counts
together. **Tour:** `shouldAutoStartTour` (account under 24h, once per person). **Admin screenshot "HTTP 500":** only the backend restarting; not a bug.

**Attacks:** run in tests: cross-organization and role attempts on the new knowledge routes, hostile/oversized/prompt-injection documents, name-edit tampering,
Google link with another `sub` or a switched-off account. Reasoned only: pre-registration before Google linking.

**Not done / to check:** why the call stalls after a graceful `end_call` (above); CI; a fresh real call to confirm Listen and Live; model-based knowledge search;
speech and voice providers are not part of the system check; Razorpay; AWS server. The owner asked about general UI lag: nothing measured or changed (no
single cause found); ask which page, then profile it.

## Session 2026-12-12 (later): fixes, then deployment to AWS Mumbai and Cloudflare

- **Fix (test first):** linking Google to a password account now ends that password, its sessions and remembered browsers; accounts without a password can
  set one (`users.has_password`, migration 035, already applied to the live database; Profile says "Set a password").
- **Deployed:** IAM deploy user with MFA, one arm64 server with an Elastic IP, hardening (key-only SSH, firewall, fail2ban, swap, auto updates, log
  rotation), images built on the server, env files created there, DNS records, certificates, two Pages projects, Google sign-in addresses, Plivo switch.
- **Checked:** health and HTTPS on all four addresses, a reboot, a signed imitation inbound webhook, outside port/TLS/webhook/sign-in tests.
- Plivo had been holding an outdated webhook secret, so inbound calls were probably being refused before the switch.

## Session 2026-12-12 (end): `dev` branch and automatic publishing

- Built test-first (`apps/voice/tests/test_autodeploy.py`, 7 red then green; voice suite 1099 passed): `/busy`, the server's update script and timer,
  CI jobs for backend and websites, the website upload job. CI needed Supabase's roles and an empty `backend/.env` for the backend tests.
- Owner created the Cloudflare token and the two GitHub secrets. Mac's local services restarted on the `kaho_dev` database.


## Session 2026-12-13: Koyal, the speech-to-text search, and what the caller hears

Long session, all of it on `dev`, published to `main` at the end as `94e0e65`.

**Plivo Koyal TTS, built to the owner's written spec.** `apps/voice/koyal_tts.py` over Plivo's realtime websocket, with 20 tests and a sample
script; Deepgram/Smallest untouched as the default until the owner switched the Mac. Fallback on any Koyal error, never a silent call. Measured on
real calls: first audio 72-93ms median against Smallest meher's 341ms. Still not done from that spec: the pronunciation dictionary (the owner has
never said how "Kaho" should sound) and a same-script comparison against meher.

**Speech to text, searched and switched three times in one evening.** The owner asked for something free and good at Hindi. Groq Whisper
(`large-v3`, then `turbo`) was tried on real calls and was worse, not better: garbled names, and on one call it accepted the wrong Aadhaar digits
and the model read out the loan anyway. AssemblyAI's `assemblyai-stt-3-7-realtime-agent` ($0.45/hr, $50 free credit ~ 111 hours) heard the owner
properly and is what the Mac runs now. Pipecat 1.12 does not know that model's name, so `main.py` adds it to the family or the Hindi/English
steering is silently dropped.

**What the caller hears is now the agent's own.** Call settings grew a **voice** (three Koyal voices, two women and a man, read from Plivo's own
list) with a Preview that plays a recorded clip fetched at start-up, and a **background sound** (none / home / call_center) generated in code.
Both publish like every other setting. `server.from_agent()` is now the one place a published setting becomes a call argument, with a test that
`build_worker` takes each name, because the risk the owner named was a setting that saves, publishes and then quietly does nothing.

**Also built:** a faster hang-up after goodbye (quiet for 2s, 8s at most, after two calls sat open for 8s of silence); backchanneling, off by
default; hanging up on an answering machine, following the agent's existing setting; `PRONUNCIATIONS`; masking turned off by the owner's decision;
local recordings playable without Supabase; one Plivo number usable by more than one organization.

**Checks:** voice suite 1221 passed, backend 1144 passed (34 skipped), ruff and eslint clean, the Studio builds. A developer's own `.env` was
leaking into the test run; `tests/conftest.py` now pins the new settings off.

**Break-it pass on the new code:** hostile voice names, sound names, 10,000-character values, path traversal, null bytes, empty/odd/huge audio
chunks, a flood of interim transcripts, regex characters in a pronunciation rule. One real bug found **in the new code and fixed before
committing**: a non-string voice name from the Studio crashed the call at startup. The rest held.

**Published to `main` with the owner's explicit yes, knowing that masking is off live and that migration 036 removes the one-organization-per-number
rule with the first add still unchecked.** Nothing in this session has been heard on a real call.

## Session 2026-12-13/14: admin control and the approval rule

- **Built test-first:** the admin activity and error views (`audit_log.user_id`, migration 037), approval of plan choices (038 backfills waiting ones),
  ownership proof for phone numbers, admin-set passwords, unmasked numbers for admins, truthful local health check, tour and plans page changes.
- **Security audit result:** top-ups and locked organizations were already safe, including by API key (an earlier suspicion there was wrong). Two real
  gaps were closed: a plan choice reached no admin, and a number could be added without proof.
- **Checks at push:** voice 1230 passed, backend 1168 passed (34 skipped), website 146, CI green. One website test (`theme.test.js`) fails on this
  Mac only because the folder path has a space.
- **No real phone call** has tested any voice change from 2026-12-13 beyond those in section 1.

## Session 2026-12-15: AssemblyAI TTS question

- **No code, no tests.** Web research only: AssemblyAI-TTS-1.1 vs Plivo Koyal (price, latency, languages, hosting). Verdict and the listening test to run are in the header.
- **Nothing pushed to `main`.** Only `dev` was pushed; publishing to `main` waits for the owner's say-so.

## Session 2026-12-16: readiness, cost per minute, tool-call accuracy

- **No product code, env file or live service changed; no tests run.** Live database, telephony records and cloud bill were read only.
- **Readiness answer:** fit for a hand-held pilot with a few customers, not yet for public sale or regulated industries.
- **Cost report** and **tool-call accuracy report** written to `~/.kaho/` (see the header). Both use test calls only, and parts are estimates.
- **Next:** owner picks the use case and approves the spend; then run the scenarios, then propose fixes for approval, test first.

## Session 2026-12-18 to 12-20: launch hygiene, motion Part 1, security audit

- **Studio:** bigger three-dots button and future-dated payment tests (`9c43405`, `ac3b46c`, Aayushi).
- **Launch:** no way into the Studio from kahoai.in; app. and admin. are noindex; sitemap dates. Footer hash re-taken on the owner's say-so.
- **Website:** contact column in the footer, section links work from every page (`cc96591`). HSTS (`5867d32`).
- **Tests:** `scripts/capped.mjs` caps memory and time after a runaway test filled the Mac.
- **Motion Part 1:** shared components and tests (`d38e3c4`), not yet used on any page.
- **Tests as the audit report records them (not re-run for this handoff):** API 1179 (34 skipped), Studio 197, admin 13, voice 1239, website 84.
- **Handoff updated** and motion Part 2 recorded as the next task. No code changed by this step.

## Session 2026-12-20 (night): motion Part 2 and Storage names published

- **Motion Part 2** built and published (`23daf07`). A delete that is still in its Undo window is sent if the page is reloaded or closed; after a
  crash or while offline it is not sent and the item comes back.
- **Storage:** `62cc6e7` (no re-upload of unchanged record files), then `abad6de` (readable folder and file names, migration 039).
- **Checked:** CI run 132 passed; the server reported `a67b49b` with `backend` and `voice` healthy at 22:50 IST.
