# Selling & Hosting Playbook — Strength Portal

A practical, non-jargon guide to **how to sell this software**, **how to deliver
it**, **how to price it**, **how to cancel someone**, and **how to avoid the
Windows virus-warning for free**. Read this once end-to-end; it answers the
questions you raised.

---

## 0. The one idea that makes everything simpler

**You do not need to buy a server.** This app's "server" is **Firebase** (Google's
cloud). Firebase already stores the data and handles logins, on Google's machines,
with a **free tier** that is generous enough for many schools. So in most cases
your only real cost is your time — not hosting.

A "server" / VPS only becomes useful if you later want a **single web address**
that everyone opens (true SaaS). Even then, the *app file* is tiny and can sit on
**free static hosting** (see §5). Keep this in mind as you read the options below.

---

## 1. The three ways to deliver (and sell) the app

| # | Model | Who owns the Firebase (data) | How the buyer runs it | Best sold as |
|---|---|---|---|---|
| **A** | **Standalone copy** | The **buyer** (their own Firebase project) | You give them the app (web link / .exe / .apk) pointed at *their* Firebase | **One-time purchase** |
| **B** | **You-host-per-buyer** | **You** create one Firebase project **per school** | They just open a link and log in; you manage everything | **Monthly / yearly rent** |
| **C** | **Full SaaS (multi-tenant)** | **You** (one shared Firebase, schools separated by the per-school rules already built) | Everyone opens **one web address**; each school sees only its own data | **Monthly subscription** |

**My recommendation for you:** start with **Model B** (you-host a separate Firebase
per school) for paying customers, and **Model A** (standalone) for buyers who
insist on owning everything and paying once. Model B gives you the **kill-switch**
(you can suspend a non-payer instantly) and keeps non-technical buyers happy
(they do nothing technical). Model C (true SaaS) is the long-term goal once you
have many schools — the per-school data isolation is already built and tested, so
it is ready when you are.

### Why Model B is easiest for non-technical buyers
Your worry — *"everybody won't be a technical guy, they won't understand the
opening screen"* — is solved by Model B: **you** do the Firebase setup once (10
minutes, see `FIREBASE-SETUP.md`), then hand the school a **link + their Super
Admin username/password**. They never see Firebase. The "connect your cloud"
opening screen only appears in **Model A** (standalone), and even then you can do
that step *for* them before you hand it over, so they never see it either.

---

## 2. Pricing — suggested rates

These are starting points for the Pakistan market (adjust to your cost and the
buyer's size). Charge **per school** (a school = one Firebase/one Super Admin).

| What you sell | Suggested price (PKR) | Suggested price (USD) | Notes |
|---|---|---|---|
| **Monthly rent** (Model B, you host + support) | **Rs 3,000 – 8,000 / school / month** | ~$10 – $30 | Lower for small schools, higher for large/multi-campus. Includes updates + support. |
| **Yearly rent** (discounted) | **Rs 30,000 – 80,000 / school / year** | ~$120 – $300 | = ~2 months free vs monthly. Encourages commitment. |
| **One-time standalone** (Model A, they own it) | **Rs 120,000 – 300,000 / school** | ~$450 – $1,100 | Higher because there's no recurring revenue; optional paid "support/updates" add-on afterward. |
| **Setup / onboarding fee** (one-time) | **Rs 10,000 – 25,000** | ~$40 – $90 | For importing their existing data, creating accounts, training. Charge this on top. |
| **Multi-school / organization** (e.g. a whole garrison/region) | **Negotiated bundle** | — | Discount per school but larger total; this is your best deal. |

**Rules of thumb:**
- **Recurring beats one-time** for your income stability — push monthly/yearly.
- Make **one-time ~ 24–40× the monthly** so recurring isn't obviously cheaper.
- Always add the **setup fee** — importing data and training is real work.
- Offer a **free 30-day demo** (the demo build already has a trial lock) to close sales.

---

## 3. How to cancel / suspend a buyer (stop a non-payer)

You have **three independent levers** — use whichever fits the model:

1. **Online kill-switch (works in every model).** Every paid/demo build can be
   pointed at a `licenses.json` file you host (the `--kill-url` option). To
   suspend a school, edit that file to mark them blocked; next time their app
   checks in, it locks. To restore, flip it back. This is the fastest, remote,
   no-visit way. (See `UPDATES.md` for the file format.)
2. **Licence key expiry (Model A standalone).** Keys are `SP-…` with a built-in
   **expiry date** (see §7). When it lapses, the app asks for a new key. Issue a
   fresh key only after payment.
3. **Firebase off-switch (Model B/C, strongest).** Because *you* own their
   Firebase project, you can disable Auth or the database in the Firebase console
   — the app simply stops working until you re-enable it. Nothing is more final.

> Combine #1 + #3 for Model B: the kill-switch for a polite lock screen, the
> Firebase switch as the hard backstop.

---

## 4. Avoiding the Windows "virus" warning **for free** (no paid signing)

The blue **"Windows protected your PC"** box is the SmartScreen warning for an
**unsigned** app. You asked for a free alternative to the $10/month signing. Here
they are, best first:

1. **Sell the web version, not the .exe (the real free fix).** The warning only
   exists for the **downloaded .exe**. If the school opens the app as a **web link**
   (Model B/C, hosted on a free host — see §5) there is **no .exe and no warning at
   all**. The browser app does everything the .exe does. For most schools this is
   actually *better* (nothing to install, auto-updates). **This is the option I
   recommend.** Keep the .exe only for people who specifically want a desktop app.
2. **Ship the installer and teach one click.** If they want the desktop app, tell
   them: at the warning click **More info → Run anyway** (once). Put a one-line
   note + screenshot in your delivery message. It's safe; it's just unsigned.
3. **Let reputation build.** SmartScreen eases as a given file is downloaded by
   more people over time. Low volume = it stays, so this helps slowly.
4. **Submit the file to Microsoft.** You can submit the .exe at Microsoft's
   "Submit a file for analysis" page; if they clear it, the warning softens. Not
   instant, not guaranteed, but free.
5. **Android has no such warning** — the APK uses "allow unknown sources" instead,
   so for phone-first schools this is a non-issue.

> Bottom line: **lead with the web link.** It removes the warning for free and
> makes you look more professional (no install, instant updates). Offer the .exe
> as a secondary option with the one-click note.

---

## 5. Hosting — where the app lives, and economical servers

**The app is one small HTML file.** It can be served from **free static hosting**:

| Host | Cost | Good for |
|---|---|---|
| **Firebase Hosting** | Free tier | Natural pair with the Firebase backend; one command to deploy. |
| **GitHub Pages** | Free | What your `own` build effectively uses now; simple. |
| **Cloudflare Pages / Netlify / Vercel** | Free tier | Fast global delivery, custom domain, HTTPS included. |

For **Model C (true SaaS)** you'd point a domain (e.g. `portal.yourbrand.com`,
~Rs 2,500/year for the domain) at one of the free hosts above. **You still do not
need a VPS** for this app, because all the "server work" (database, logins) is done
by Firebase.

**If you ever do want a real server/VPS** (for other projects, a custom backend,
or full control), economical providers:
- **Contabo** — very cheap VPS (~$5–8/month for a capable machine).
- **Hetzner** — excellent price/performance (~€4–5/month), EU data centres.
- **DigitalOcean / Vultr / Linode** — ~$4–6/month entry droplets, easy to use.
- **Oracle Cloud Free Tier** — a genuinely free small VM (good for testing).
- **Local (Pakistan): e.g. Navicosoft, HostBreak** — if you want local billing/support.

For *this* app, though: **domain + free static host + Firebase = your whole
"server", at roughly the price of a domain name.**

---

## 6. Publishing the **demo** on Google Play (so it's "Play Protected")

To make the demo a proper, Play-Protect-scanned Android app:

1. **Create a Google Play Developer account** — **one-time US$25** (not monthly).
2. Build the demo APK (already automated) and, for Play, produce an **AAB**
   (Android App Bundle) — a small CI change can output this when you're ready.
3. In the **Play Console**: create the app, fill the store listing (icon,
   screenshots, description — see the marketing assets), upload the AAB, and
   submit for review.
4. Use the **Internal testing** or **Closed testing** track first (fast, invite by
   email), then **Production** when happy.
5. Once live, Google Play Protect scans it — buyers install with no "unknown
   sources" warning, and your demo looks fully legitimate.

> Alternative with no account: keep side-loading the APK (via phone browser, not
> WhatsApp). It works, but the Play listing is far more convincing to buyers and
> is the professional route for a product you sell.

---

## 7. Licence keys — how they work for a sale (recap)

For **Model A (standalone)** sales you gate the app with a licence key:

- **Format:** `SP-<ID>-<EXPC>-<SIG>`. The `<EXPC>` encodes an **expiry date**; the
  `<SIG>` is a signature only you can produce (from your secret). The app checks it
  **offline** — no internet needed.
- **Generate a key:** open **`build/licence-manager.html`** in a browser, enter the
  buyer's ID + expiry + your secret, and it produces the key. Send it to the buyer;
  they paste it into the app's activation screen to unlock.
- **Build with the gate on:** build the paid variant with `--license-secret="YOUR_SECRET"`
  (same secret the manager uses). Blank secret = no key required.
- **Renewal / cancellation:** issue a new key after payment; let the old one expire
  to stop a non-payer (plus the kill-switch in §3 for an immediate lock).

For **Model B/C** you usually **don't need keys** — you control access through the
Firebase project you host (§3), which is simpler.

---

## 8. No limit on users

Confirmed in the software: **a school's Super Admin can create as many accounts as
they want** — clerks, principals, teachers, viewers, staff — with no cap. (Firebase's
free tier comfortably handles this for school-sized numbers.) So a buyer is never
restricted on how many logins they make.

---

## 9. Keeping a record of everyone you sell to (your sales tracker)

People will reach you by **WhatsApp, email, and calls** — you need **one place** to
record every lead and sale, or you'll lose track. Two options:

1. **The spreadsheet** `Strength-Portal-Sales-Tracker.xlsx` (provided alongside this
   guide). It has ready columns: date, name, school/org, city, contact (phone/
   WhatsApp/email), how they found you, status (lead → demo sent → negotiating →
   sold → renewal due → cancelled), model (A/B/C), price agreed, start date, renewal
   date, licence key / Firebase project, and notes. Fill one row per contact.
   Sort/filter by "renewal date" each month to chase renewals. Keep it in your
   Google Drive so it's safe and on every device.
2. **(Later) a tiny web tracker.** If you'd like, this same portal style can host a
   small private "customers" page for you only. The spreadsheet is enough to start
   and needs no setup — use it first.

**Discipline that wins:** the moment anyone messages you, add a row. Every month,
filter by *renewal date this month* and send a reminder. That one habit is worth
more than any feature.

---

## 10. Quick decision summary

- **Default offer to a school:** Model B (you host their Firebase) + the **web link**
  (no install, no Windows warning) + **monthly rent** + a **setup fee**. Cancel via
  the kill-switch / Firebase switch.
- **Buyer insists on owning it outright:** Model A standalone, **one-time** price,
  **licence key** with expiry, optional paid updates.
- **Growing to many schools:** move toward Model C SaaS on a domain + free host;
  the per-school isolation is already built.
- **Windows warning:** lead with the **web version** (free fix). Keep the .exe as a
  secondary "Run anyway" option.
- **Demo on Play:** worth the one-time $25 for a professional listing.
- **Track every lead** in the spreadsheet from day one.
