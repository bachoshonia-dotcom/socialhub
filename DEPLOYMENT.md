# 🚀 SocialHub — გამოქვეყნების სრული გზამკვლევი

ეს დოკუმენტი ნაბიჯ-ნაბიჯ გიჩვენებს, როგორ აიტანო **საიტი** (Next.js → Vercel **ან Render**, ბაზა → Supabase) და **მობილური აპლიკაცია** (Expo → App Store / Google Play). ბოლოს არის ალტერნატივა **Docker**-ით, **CI/CD** და პრობლემების გადაჭრა.

> ⏱️ საიტის აწევა ~1 საათი; მობილური აპის store-ში გაგზავნა — 1 დღე (Apple/Google review: რამდენიმე საათიდან რამდენიმე დღემდე).

---

## სარჩევი

0. [არქიტექტურა და რა დაგჭირდება](#0-არქიტექტურა-და-რა-დაგჭირდება)
1. [ბაზა — Supabase](#1-ბაზა--supabase)
2. [გარე სერვისები — Cloudinary, Pusher, Google, LiveKit (ზარები)](#2-გარე-სერვისები)
3. [საიტი — Vercel](#3-საიტი--vercel) · ან [3R. Render.com](#3r-საიტი--rendercom)
4. [CI/CD — GitHub Actions](#4-cicd--github-actions)
5. [ალტერნატივა — Docker](#5-ალტერნატივა--docker)
6. [მობილური აპი — EAS, App Store, Google Play](#6-მობილური-აპი)
7. [ადმინისტრატორი](#7-ადმინისტრატორი)
8. [გაშვებამდე — საბოლოო checklist](#8-გაშვებამდე--checklist)
9. [პრობლემების გადაჭრა](#9-პრობლემების-გადაჭრა)

---

## 0. არქიტექტურა და რა დაგჭირდება

```
 ┌────────────── ვები ──────────────┐        ┌──────── მობილური ────────┐
 │  ბრაუზერი  (HttpOnly cookie)      │        │  iOS / Android (Expo)     │
 └───────────────┬───────────────────┘        │  Bearer token, SecureStore │
                 │                            └─────────────┬─────────────┘
                 ▼                                          ▼
        ┌───────────────────────────────────────────────────────────┐
        │  Next.js (Vercel) — გვერდები + /api/*  (ერთი API ორივესთვის) │
        └───┬──────────────┬──────────────┬──────────────┬──────────┘
            ▼              ▼              ▼              ▼
     Supabase Postgres  Cloudinary      Pusher        Expo Push
     (Prisma, RLS)      (ფოტო/ვიდეო)    (real-time)   (APNs / FCM)
```

| ანგარიში | რისთვის | ფასი |
|---|---|---|
| [GitHub](https://github.com) | კოდი, CI/CD | უფასო |
| [Supabase](https://supabase.com) | PostgreSQL ბაზა | უფასო გეგმა (არააქტიური პროექტი ერთი კვირის შემდეგ „იძინებს") |
| [Vercel](https://vercel.com) | საიტი + API | Hobby უფასოა (არაკომერციული); კომერციულისთვის Pro |
| [Cloudinary](https://cloudinary.com) | მედია | უფასო გეგმა |
| [Pusher Channels](https://pusher.com/channels) | real-time | უფასო Sandbox |
| [Expo](https://expo.dev) | მობილური build / push / OTA | უფასო გეგმა (build-ების თვიური ლიმიტით) |
| [Apple Developer Program](https://developer.apple.com/programs/) | App Store | $99 / წელი |
| [Google Play Console](https://play.google.com/console) | Google Play | $25 ერთჯერადად |

ლოკალურად: **Node.js 22**, **git**. Mac **არ** გჭირდება — iOS build-ს EAS ღრუბელში აკეთებს.

---

## 1. ბაზა — Supabase

### 1.1 პროექტის შექმნა
1. [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**
2. **Region** — მომხმარებლებთან ახლოს (მაგ. `Central EU (Frankfurt)`). დაიმახსოვრე — Vercel-ის რეგიონსაც ამას შეუსაბამებ (ნაბიჯი 3.4).
3. **Database password** — ძლიერი პაროლი; შეინახე პაროლების მენეჯერში.

### 1.2 pg_cron (stories-ის ავტომატური წაშლა)
**Database → Extensions** → მოძებნე `pg_cron` → **Enable**.
> ⚠️ ეს მიგრაციებამდე გააკეთე — მიგრაცია pg_cron-ის დავალებას (ყოველ 10 წუთში ვადაგასული stories-ის წაშლა) მხოლოდ მაშინ ქმნის, თუ extension უკვე ჩართულია. თუ დაგავიწყდა, ჩართე და `prisma migrate reset`-ის **გარეშე** SQL Editor-ში გაუშვი:
> ```sql
> select cron.schedule('delete-expired-stories', '*/10 * * * *', 'select app_private.delete_expired_stories()');
> ```

### 1.3 Connection string-ები
ზედა ზოლში **Connect** → **ORMs** (ან **Connection string**). დაგჭირდება ორი:

| ცვლადი | რომელი | პორტი | რისთვის |
|---|---|---|---|
| `DATABASE_URL` | **Transaction pooler** | `6543` | აპლიკაცია (serverless — ბევრი მოკლე კავშირი) |
| `DIRECT_URL` | **Session pooler** | `5432` | `prisma migrate` |

`DATABASE_URL`-ს ბოლოში **აუცილებლად** მიუწერე `?pgbouncer=true&connection_limit=1`:

```
DATABASE_URL="postgresql://postgres.abcdefgh:PASSWORD@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres.abcdefgh:PASSWORD@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"
```

> 💡 პაროლში სპეციალური სიმბოლოები (`@ # / ? %` …) URL-encode უნდა იყოს (`@` → `%40`). ყველაზე მარტივია პაროლი მხოლოდ ასოებითა და ციფრებით.
> 💡 „Direct connection" (`db.<ref>.supabase.co`) მხოლოდ IPv6-ზე მუშაობს — GitHub Actions და ბევრი ქსელი მას ვერ წვდება. ამიტომ `DIRECT_URL`-ად **Session pooler** გამოიყენე.

### 1.4 ცხრილების შექმნა (მიგრაციები)
პროექტის ფოლდერში:

```bash
npm install
```

```bash
DATABASE_URL="<DIRECT_URL-ის მნიშვნელობა>" DIRECT_URL="<DIRECT_URL-ის მნიშვნელობა>" npx prisma migrate deploy
```

ეს ქმნის ყველა ცხრილს, ინდექსს, ტრიგერს და **Row Level Security** პოლიტიკას. შემოწმება: **Table Editor** — ცხრილები ჩანს და თითოეულზე წერია „RLS enabled".

> 🔁 შემდგომი ცვლილებებისას მიგრაციებს GitHub Actions თავად გაუშვებს (ნაწილი 4) — ან გაიმეორე ეს ბრძანება.
> ⛔ **production-ზე `npm run db:seed` არ გაუშვა** — seed ყველა ცხრილს ასუფთავებს (production-ში თავადაც უარს ამბობს).

---

## 2. გარე სერვისები

### 2.1 JWT და Cron საიდუმლოები
```bash
openssl rand -base64 48
```
გაუშვი ორჯერ: ერთი → `JWT_SECRET`, მეორე → `CRON_SECRET`.

### 2.2 Cloudinary (ფოტო/ვიდეო) — სავალდებულო
1. დარეგისტრირდი → **Dashboard** (ან **Settings → API Keys**)
2. გადაიწერე: **Cloud name** → `CLOUDINARY_CLOUD_NAME`, **API Key** → `CLOUDINARY_API_KEY`, **API Secret** → `CLOUDINARY_API_SECRET`

> რატომ სავალდებულო: Vercel-ის ფაილური სისტემა read-only-ა. ფაილები ბრაუზერიდან/აპიდან **პირდაპირ** Cloudinary-ზე იტვირთება ხელმოწერილი მოთხოვნით (`/api/upload/sign`), ამიტომ Vercel-ის 4.5 MB ლიმიტი არ მოქმედებს — დიდი ფოტოც და ვიდეოც იტვირთება.

### 2.3 Pusher (real-time) — Vercel-ზე სავალდებულო
1. [dashboard.pusher.com](https://dashboard.pusher.com) → **Channels** → **Create app** (cluster — მაგ. `eu`)
2. **App Keys**: `app_id` → `PUSHER_APP_ID`, `key` → `NEXT_PUBLIC_PUSHER_KEY`, `secret` → `PUSHER_SECRET`, `cluster` → `NEXT_PUBLIC_PUSHER_CLUSTER`
3. **Webhooks** (საიტის აწევის შემდეგ, ნაბიჯი 3.5): URL `https://<შენი-დომენი>/api/pusher/webhook`, ტიპი **Channel existence** — online სტატუსი მყისიერად ქრება, როცა მომხმარებელი გადის.

> Pusher-ის გარეშე აპი ჩაშენებულ SSE-ზე გადადის, რაც მხოლოდ **ერთ** სერვერზე მუშაობს (Docker). Vercel-ზე (serverless, ბევრი ინსტანსი) Pusher აუცილებელია.

### 2.4 Google Login — არასავალდებულო
1. [console.cloud.google.com](https://console.cloud.google.com) → **APIs & Services → OAuth consent screen** — შეავსე (app name, support email, privacy policy URL: `https://<დომენი>/privacy`)
2. **Credentials → Create credentials → OAuth client ID** → **Web application**
3. **Authorized redirect URIs**: `https://<შენი-დომენი>/api/auth/google/callback`
4. `GOOGLE_CLIENT_ID` და `GOOGLE_CLIENT_SECRET`

ცარიელი ცვლადების შემთხვევაში „Continue with Google" ღილაკი უბრალოდ არ ჩანს.

### 2.5 LiveKit (ხმოვანი და ვიდეო ზარები) — არასავალდებულო
ზარის ხმა და ვიდეო LiveKit-ის სერვერებზე გადის. ის ზარს მობილურ ინტერნეტზე და მკაცრ Wi-Fi ქსელებშიც აკავშირებს (TURN ჩაშენებულია). დარეკვას, მიღებას და გათიშვას თავად საიტი მართავს.

1. [cloud.livekit.io](https://cloud.livekit.io) → **Sign up** (უფასო **Build** გეგმა საკმარისია დასაწყებად)
2. შექმენი პროექტი (მაგ. `socialhub`)
3. **Settings → API Keys → Create key**
4. გადაიწერე სამი მნიშვნელობა:
   - **WebSocket URL** (`wss://<პროექტი>.livekit.cloud`) → `LIVEKIT_URL`
   - **API Key** → `LIVEKIT_API_KEY`
   - **API Secret** → `LIVEKIT_API_SECRET` (ერთხელ ჩანს, Notepad-ში შეინახე)
5. ჩაწერე Render/Vercel-ის Environment-ში და გააკეთე redeploy.

ცარიელი ცვლადების შემთხვევაში ჩატში ზარის ღილაკები უბრალოდ არ ჩანს.

**რა მუშაობს:**
- 📞 ხმოვანი და 📹 ვიდეო ზარი 1:1 ჩატში (საიტი ↔ საიტი, საიტი ↔ აპი, აპი ↔ აპი)
- შემომავალი ზარის ფანჯარა (საიტზე ნებისმიერ გვერდზე, აპში სრულ ეკრანზე)
- მიკროფონის/კამერის გამორთვა, კამერის გადართვა, დინამიკი (აპში)
- ჩატში ჩნდება ჩანაწერი („Video call · 3:12", „Missed voice call") და „Call back" ღილაკი
- ტელეფონზე push შეტყობინება „Incoming call" (Firebase-ის დაყენების შემდეგ, 6.3)

> 🎤 **ხმოვანი შეტყობინებები** დამატებით არაფერს საჭიროებს: ისინი Cloudinary-ზე ინახება (2.2) და ყველა მოწყობილობაზე იკვრება (Cloudinary mp3-ად გარდაქმნის).

> ⚠️ ზარებისთვის მობილურ აპს **ახალი build** სჭირდება (6.4), რადგან ზარის ნაწილი native მოდულია. EAS Update-ით (OTA) ვერ განახლდება.

---

## 3. საიტი — Vercel

### 3.1 კოდის ატვირთვა GitHub-ზე
GitHub-ზე შექმენი **ცარიელი private** repository (README-ს გარეშე), შემდეგ:

```bash
git init -b main
```

```bash
git add . && git commit -m "SocialHub"
```

```bash
git remote add origin https://github.com/<შენი-username>/socialhub.git
```

```bash
git push -u origin main
```

> `.env`, `node_modules`, `google-services.json` და სხვა საიდუმლოები `.gitignore`-შია — repository-ში არ მოხვდება.

### 3.2 პროექტის იმპორტი
1. [vercel.com/new](https://vercel.com/new) → **Import** შენი repository
2. **Framework Preset**: Next.js (ავტომატურად) · **Root Directory**: `./` (ფესვი — `mobile/` ვერცელზე არ იგება)
3. Build/Install ბრძანებები — ნაგულისხმევი (`npm run build` თავად აკეთებს `prisma generate`-ს)
4. **ჯერ ნუ დააჭერ Deploy-ს** — ჯერ ცვლადები (3.3)

### 3.3 Environment Variables
**Environment Variables** სექციაში (Production + Preview):

| ცვლადი | მნიშვნელობა | სავალდ. |
|---|---|---|
| `DATABASE_URL` | Supabase Transaction pooler (6543, `?pgbouncer=true&connection_limit=1`) | ✅ |
| `DIRECT_URL` | Supabase Session pooler (5432) | ✅ |
| `JWT_SECRET` | `openssl rand -base64 48` | ✅ |
| `APP_URL` | `https://<შენი-დომენი>` (პირველად შეიძლება ცარიელი — Vercel-ის დომენს თავად აიღებს) | ✅ |
| `CRON_SECRET` | `openssl rand -base64 48` | ✅ |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | Cloudinary | ✅ |
| `PUSHER_APP_ID` / `PUSHER_SECRET` | Pusher | ✅ |
| `NEXT_PUBLIC_PUSHER_KEY` / `NEXT_PUBLIC_PUSHER_CLUSTER` | Pusher | ✅ |
| `NEXT_PUBLIC_DEMO_MODE` | `false` | ✅ |
| `CONTACT_EMAIL` | საკონტაქტო ელფოსტა (ჩანს /privacy და /terms გვერდებზე; store-ებს სჭირდება) | ✅ |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth | — |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | LiveKit Cloud: ხმოვანი/ვიდეო ზარები (2.5) | — |
| `EXPO_ACCESS_TOKEN` | მხოლოდ თუ Expo-ში „Enhanced push security" ჩართე | — |
| `NEXT_PUBLIC_IOS_APP_ID` | App Store ID (iOS აპის გამოსვლის შემდეგ — Safari-ში „Open in app" ბანერი) | — |

> ⚠️ `NEXT_PUBLIC_*` ცვლადები build-ის დროს ჩაიწერება კოდში — მათი შეცვლის შემდეგ **Redeploy** საჭიროა.

### 3.4 Deploy და რეგიონი
1. **Deploy** → 2–4 წუთი
2. **Settings → Functions → Function Region** → აირჩიე Supabase-ის რეგიონთან უახლოესი (მაგ. Frankfurt `fra1`). ეს ყველაზე მნიშვნელოვანი სიჩქარის პარამეტრია — თითოეული API მოთხოვნა ბაზასთან რამდენჯერმე „დადის".
3. **Settings → Domains** → დაამატე შენი დომენი (ან დატოვე `*.vercel.app`)
4. `APP_URL` = საბოლოო დომენი (`https://…`, ბოლო `/`-ის გარეშე) → **Deployments → … → Redeploy**

### 3.5 Deploy-ის შემდეგ
- [ ] `https://<დომენი>/api/health` → `{"status":"ok","db":"ok"}`
- [ ] რეგისტრაცია → onboarding → პოსტი ფოტოთი (ამოწმებს Cloudinary-ს)
- [ ] ორ ბრაუზერში ორი მომხმარებელი — მესიჯი მყისიერად მივიდა, „typing…" ჩანს (ამოწმებს Pusher-ს)
- [ ] Pusher webhook → `https://<დომენი>/api/pusher/webhook` (2.3, ნაბიჯი 3)
- [ ] Google OAuth redirect URI production დომენით (2.4)
- [ ] გაზიარების preview: ჩასვი ლინკი Facebook-ის [Sharing Debugger](https://developers.facebook.com/tools/debug/)-ში ან Slack-ში — უნდა გამოჩნდეს ბრენდირებული სურათი (1200×630)
- [ ] `https://<დომენი>/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/privacy`, `/terms`
- [ ] [Google Search Console](https://search.google.com/search-console) → დაამატე დომენი → Sitemaps → `sitemap.xml`
- [ ] ადმინის მინიჭება (ნაწილი 7)

> 🕒 **Cron:** `vercel.json` ვადაგასულ stories-ს დღეში ერთხელ ასუფთავებს (Hobby გეგმის ლიმიტი). ეს მხოლოდ სარეზერვოა — მთავარ სამუშაოს pg_cron (ყოველ 10 წუთში) და თავად API აკეთებს. Pro გეგმაზე შეგიძლია `"schedule": "0 * * * *"`.

---

## 3R. საიტი — Render.com

Vercel-ის ალტერნატივა. Render აპს ჩვეულებრივ, მუდმივად გაშვებულ სერვერად უშვებს, ამიტომ:
- **Pusher არასავალდებულოა** — ერთ ინსტანსზე ჩაშენებული real-time (SSE) მუშაობს
- **Cloudinary სავალდებულოა** — Render-ის დისკი ყოველ deploy-ზე სუფთავდება
- მიგრაციები **ავტომატურად** ეშვება ყოველ გაშვებაზე (`render.yaml` → `startCommand`)
- Repository-ში უკვე არის **`render.yaml`** (Blueprint) — Render მისგან ყველაფერს თავად აწყობს

### 3R.1 სერვისის შექმნა
1. ჯერ შეასრულე **ნაწილი 1** (Supabase) და **2.1–2.2** (Cloudinary); Pusher (2.3) — სურვილისამებრ
2. [dashboard.render.com](https://dashboard.render.com) → **Sign in with GitHub**
3. **New + → Blueprint** → **Connect** შენი `socialhub` repository (საჭიროების შემთხვევაში **Configure account** → მიეცი Render-ს ამ repository-ზე წვდომა)
4. Blueprint Name: `socialhub` → Render აჩვენებს სერვისს `socialhub` (web, free, Frankfurt) და გთხოვს ცვლადებს:

| ცვლადი | მნიშვნელობა |
|---|---|
| `DATABASE_URL` | Supabase Transaction pooler (6543) + `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL` | Supabase Session pooler (5432) |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | Cloudinary |
| `CONTACT_EMAIL` | საკონტაქტო ელფოსტა |
| `PUSHER_*`, `NEXT_PUBLIC_PUSHER_KEY` | Pusher — ან **დატოვე ცარიელი** |
| `GOOGLE_CLIENT_ID` / `_SECRET` | Google — ან ცარიელი |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | LiveKit (ზარები, 2.5) — ან ცარიელი |

> უკვე გაშვებულ სერვისზე ახალი ცვლადები ხელით დაამატე: **socialhub → Environment → Add Environment Variable** → **Save, rebuild, and deploy**.

`JWT_SECRET` და `CRON_SECRET` Render **თავად** აგენერირებს. `APP_URL` არ გჭირდება — აპი Render-ის მისამართს (`https://socialhub-xxxx.onrender.com`) ავტომატურად იგებს.

5. **Apply** → პირველი build ~5–8 წუთი (**Logs**-ში ჩანს). წარმატებისას: `No pending migrations` / `Applying migration …` → `Ready`.

### 3R.2 შემოწმება
- `https://<შენი>.onrender.com/api/health` → `{"status":"ok","db":"ok"}`
- რეგისტრაცია → პოსტი ფოტოთი → ორ ბრაუზერში მესიჯი (real-time)
- ადმინი — ნაწილი 7

### 3R.3 საკუთარი დომენი (არასავალდებულო)
Service → **Settings → Custom Domains → Add** → DNS-ში ჩაწერე Render-ის მიერ ნაჩვენები CNAME. შემდეგ **Environment** → დაამატე `APP_URL=https://შენი-დომენი` → **Save, rebuild, and deploy**.

### 3R.4 კარგია იცოდე
- **Free** ინსტანსი ~15 წუთი უმოქმედობის შემდეგ „იძინებს" — პირველი გახსნა ~1 წუთს გრძელდება. მუდმივად ჩართულისთვის: Settings → **Instance Type → Starter**.
- `NEXT_PUBLIC_*` ცვლადის შეცვლის შემდეგ საჭიროა ხელახალი build: **Manual Deploy → Clear build cache & deploy**.
- ყოველი `git push` `main`-ზე ავტომატურად აახლებს საიტს (`mobile/` და `*.md` ცვლილებები build-ს არ იწვევს).
- Google OAuth redirect: `https://<შენი>.onrender.com/api/auth/google/callback`; Pusher webhook: `https://<შენი>.onrender.com/api/pusher/webhook`.
- მობილური აპის `EXPO_PUBLIC_API_URL` = Render-ის მისამართი (6.1).
- GitHub Actions-ის `deploy.yml` Render-ს არ სჭირდება (Vercel-ის ნაწილი თავად გამოტოვდება); CI კვლავ ამოწმებს ყოველ push-ს.

| პრობლემა | გამოსავალი |
|---|---|
| Build: `JavaScript heap out of memory` | Environment → `NODE_OPTIONS=--max-old-space-size=1536`, ან Starter ინსტანსი |
| Deploy ჩავარდა, Logs-ში `P1001` | `DIRECT_URL`/`DATABASE_URL` — Supabase **pooler** მისამართები (არა `db.<ref>.supabase.co`) |
| `Health check failed` | Logs-ში ნახე შეცდომა გაშვებისას (ხშირად — არასწორი `DATABASE_URL`) |

---

## 4. CI/CD — GitHub Actions

`.github/workflows/`-ში სამი workflow-ია:

| ფაილი | როდის | რას აკეთებს |
|---|---|---|
| `ci.yml` | ყოველ PR-ზე და `main`-ზე push-ისას | lint · TypeScript · Prisma validate · მიგრაციები სუფთა Postgres-ზე · schema drift შემოწმება · seed · build · `/api/health` · მობილურის typecheck/lint/web bundle · Docker image build |
| `deploy.yml` | `main`-ზე push (თუ `mobile/` ან `*.md` არ შეცვლილა) და ხელით | ① `prisma migrate deploy` → Supabase ② Vercel production deploy ③ smoke test ④ Docker image → GHCR |
| `mobile.yml` | ხელით (Actions → Mobile (EAS) → Run workflow) | EAS build (+ store-ში გაგზავნა) ან OTA update |

### 4.1 აირჩიე Vercel deploy-ის გზა
- **ა) Vercel Git Integration (უმარტივესი):** Vercel თავად აწყობს ყოველ push-ზე. GitHub-ში დაამატე მხოლოდ `DATABASE_URL` და `DIRECT_URL` secrets — `deploy.yml` მიგრაციებს გაუშვებს, Vercel-ის job კი გამოტოვდება (`VERCEL_TOKEN` არ არის).
  > ⚠️ ამ ვარიანტში Vercel-ის build და მიგრაცია პარალელურად მიმდინარეობს. ახალი სვეტის დამატებისას უსაფრთხოა ჯერ მიგრაცია, შემდეგ კოდი — ან გამოიყენე ვარიანტი ბ.
- **ბ) Deploy GitHub Actions-იდან (რეკომენდებული):** მიგრაცია → deploy → smoke test მკაცრი თანმიმდევრობით.
  1. Vercel → Project → **Settings → Git** → **Disconnect** (რომ ორჯერ არ აიწყოს)
  2. ლოკალურად: `npx vercel link` → შექმნის `.vercel/project.json`-ს, საიდანაც აიღებ `orgId` და `projectId`
  3. [vercel.com/account/tokens](https://vercel.com/account/tokens) → **Create Token**

### 4.2 GitHub Secrets და Variables
Repository → **Settings → Secrets and variables → Actions**

**Secrets:**

| სახელი | მნიშვნელობა |
|---|---|
| `DATABASE_URL` | Supabase (Transaction pooler) |
| `DIRECT_URL` | Supabase (Session pooler) |
| `VERCEL_TOKEN` | Vercel token (ვარიანტი ბ) |
| `VERCEL_ORG_ID` | `.vercel/project.json` → `orgId` |
| `VERCEL_PROJECT_ID` | `.vercel/project.json` → `projectId` |
| `EXPO_TOKEN` | expo.dev → Account settings → **Access tokens** (მობილურის workflow-სთვის) |

**Variables** (იგივე გვერდი, „Variables" ჩანართი):

| სახელი | მაგალითი |
|---|---|
| `APP_URL` | `https://socialhub.example.com` (smoke test) |
| `NEXT_PUBLIC_PUSHER_KEY` | Pusher key (Docker image-სა და OTA update-ისთვის) |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | `eu` |
| `EXPO_PUBLIC_API_URL` | `https://socialhub.example.com` (OTA update-ისთვის) |

> 🔒 სურვილისამებრ: **Settings → Environments → New environment** `production` → **Required reviewers** — production deploy და მიგრაცია მხოლოდ შენი დადასტურების შემდეგ გაეშვება.
> რომელიმე secret-ის არარსებობისას შესაბამისი job **გამოტოვდება** და არ ჩავარდება — workflow-ის merge setup-მდეც უსაფრთხოა.

### 4.3 შემოწმება
`main`-ზე push → **Actions** ჩანართი → `CI` და `Deploy` მწვანე უნდა იყოს. Deploy-ის Summary-ში ჩანს production URL. Docker image: **Packages** → `ghcr.io/<owner>/<repo>:latest`.

---

## 5. ალტერნატივა — Docker

საკუთარ სერვერზე (VPS, Railway, Render, Fly.io, Kubernetes…). Image: Next.js **standalone** სერვერი + Prisma, non-root მომხმარებელი, HEALTHCHECK, გაშვებისას ავტომატური `prisma migrate deploy`.

### 5.1 ლოკალურად — ერთი ბრძანებით (ბაზა + აპი)
```bash
cp .env.example .env
```
`.env`-ში მინიმუმ `JWT_SECRET` (და სურვილისამებრ Cloudinary), შემდეგ:

```bash
docker compose --profile app up -d --build
```

გახსენი `http://localhost:3000`. დემო მონაცემები (არასავალდებულო, **მხოლოდ ტესტისთვის**):

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/socialhub" DIRECT_URL="postgresql://postgres:postgres@localhost:5432/socialhub" npm run db:seed
```

### 5.2 Image-ის აწყობა და გაშვება სერვერზე
```bash
docker build -t socialhub --build-arg NEXT_PUBLIC_PUSHER_KEY=<key> --build-arg NEXT_PUBLIC_PUSHER_CLUSTER=eu .
```

```bash
docker run -d --name socialhub -p 3000:3000 --env-file .env.production --restart unless-stopped socialhub
```

ან CI-ის მიერ აწყობილი image: `docker pull ghcr.io/<owner>/<repo>:latest`.

`.env.production` — იგივე ცვლადები, რაც 3.3 ცხრილში (`NEXT_PUBLIC_*` გარდა — ისინი build-arg-ებია). დამატებით:
- `RUN_MIGRATIONS=false` — თუ მიგრაციებს CI უშვებს
- რამდენიმე ინსტანსისას — Pusher სავალდებულოა; **ერთ** ინსტანსზე ჩაშენებული SSE საკმარისია
- ატვირთვებისთვის Cloudinary სავალდებულოა (production-ში ლოკალურ დისკზე ატვირთვა გამორთულია)

### 5.3 HTTPS
კონტეინერის წინ reverse proxy. მაგალითად [Caddy](https://caddyserver.com) — სერტიფიკატს ავტომატურად იღებს (`Caddyfile`):
```
socialhub.example.com {
  reverse_proxy localhost:3000
}
```
Proxy-მ უნდა გადასცეს `Host` / `X-Forwarded-Host` ჰედერი (Caddy და nginx-ის სტანდარტული კონფიგურაცია ასე აკეთებს) — CSRF დაცვა ორიგინს სწორედ მას ადარებს.

> Docker Hub-ის rate limit-ისას: `--build-arg NODE_IMAGE=mirror.gcr.io/library/node:22-bookworm-slim`

---

## 6. მობილური აპი

ყველა ბრძანება `mobile/` ფოლდერიდან. EAS (Expo Application Services) build-ს ღრუბელში აკეთებს — Xcode/Android Studio არ გჭირდება.

### 6.1 კონფიგურაცია
1. **Bundle ID / package** — უნიკალური უნდა იყოს მთელ store-ში. `mobile/app.config.ts`:
   ```ts
   bundleIdentifier: process.env.IOS_BUNDLE_ID ?? "com.yourcompany.socialhub",
   package: process.env.ANDROID_PACKAGE ?? "com.yourcompany.socialhub",
   ```
   > ⚠️ store-ში გამოქვეყნების შემდეგ მისი შეცვლა შეუძლებელია.
2. **API მისამართი** — `mobile/eas.json`-ში ჩაანაცვლე `https://YOUR-APP.vercel.app` შენი დომენით (`preview` და `production` პროფილებში). დაამატე Pusher-იც:
   ```json
   "env": {
     "EXPO_PUBLIC_API_URL": "https://socialhub.example.com",
     "EXPO_PUBLIC_PUSHER_KEY": "<pusher key>",
     "EXPO_PUBLIC_PUSHER_CLUSTER": "eu"
   }
   ```
   > API **აუცილებლად HTTPS** — Android-ის release build-ი და iOS შიფრაციის გარეშე HTTP-ს ბლოკავს.
3. **აიკონები** — `mobile/assets/` (icon 1024×1024, Android adaptive icon, splash) უკვე ბრენდირებულია; სურვილისამებრ ჩაანაცვლე იმავე ზომებით.

### 6.2 EAS პროექტი
```bash
cd mobile && npm install
```

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest init
```

`init` დაბეჭდავს **project ID**-ს. ჩასვი `mobile/app.config.ts`-ში:
```ts
const EAS_PROJECT_ID_DEFAULT = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx";
```
(საიდუმლო არ არის — commit გააკეთე.) ეს ჩართავს Expo Push-სა და OTA update-ებს.

### 6.3 Push notifications
**iOS:** არაფერი — პირველი `eas build -p ios`-ისას EAS შემოგთავაზებს Push Notifications key-ს შექმნას → **Yes**.

**Android (Firebase Cloud Messaging):**
1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project** → **Add app → Android** → package name = 6.1-ის `package`
2. ჩამოტვირთე `google-services.json` → ჩადე `mobile/`-ში (git-ში **არ** მიდის). EAS-ს ფაილად მიაწოდე:
   ```bash
   npx eas-cli@latest env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment production --environment preview --visibility secret
   ```
3. **FCM V1 გასაღები Expo-სთვის:** Firebase → ⚙️ **Project settings → Service accounts → Generate new private key** (JSON) → შემდეგ:
   ```bash
   npx eas-cli@latest credentials
   ```
   → Android → production → **Google Service Account** → **Upload a Google Service Account Key for Push Notifications (FCM V1)** → აირჩიე ეს JSON.

> 📌 Expo Go-ში Android push არ მუშაობს — push-ის სატესტოდ გამოიყენე `preview` ან `development` build.

### 6.4 სატესტო build (ტელეფონზე დასაყენებლად)
```bash
npx eas-cli@latest build -p android --profile preview
```
დასრულებისას მიიღებ ლინკს/QR-ს — **APK** პირდაპირ დაყენდება ტელეფონზე.

iOS-ისთვის: ჯერ დაარეგისტრირე მოწყობილობა (`npx eas-cli@latest device:create`), შემდეგ `build -p ios --profile preview` — ან პირდაპირ TestFlight (6.6).

**სატესტო სცენარი:** შესვლა · feed · like · პოსტი **კამერიდან** · story კამერიდან · მესიჯი (მეორე მომხმარებელი ვებიდან — მყისიერად მოდის) · აპი ფონზე → მესიჯი → **push** მოვიდა → დაჭერისას ჩატი იხსნება · Menu → Delete account (სატესტო ანგარიშზე).

### 6.5 Production build
```bash
npx eas-cli@latest build -p all --profile production
```
ვერსია (`buildNumber` / `versionCode`) ავტომატურად იზრდება (`autoIncrement`). iOS-ისთვის EAS შემოგთავაზებს Apple-ში შესვლას და სერტიფიკატების ავტომატურ შექმნას → **Yes**.

### 6.6 App Store (iOS)
1. [App Store Connect](https://appstoreconnect.apple.com) → **Apps → +** → New App → Bundle ID (6.1), SKU — ნებისმიერი
2. App-ის **Apple ID** (App Information გვერდზე, ციფრები) → `mobile/eas.json` → `submit.production.ios.ascAppId`
3. გაგზავნა:
   ```bash
   npx eas-cli@latest submit -p ios --latest
   ```
   build მოხვდება **TestFlight**-ში (~10–30 წთ დამუშავება) — იქიდან შეგიძლია შენც დატესტო.
4. შეავსე:
   - **Privacy Policy URL:** `https://<დომენი>/privacy`
   - **App Privacy** (მონაცემები): Contact Info (name, email), User Content (photos/videos, messages, other), Identifiers (user ID), Usage Data → ყველა „linked to user", **არ** გამოიყენება tracking-ისთვის
   - **Age Rating:** კითხვარში მომხმარებლის კონტენტი/ჩატი → შედეგად ჩვეულებრივ 12+ ან 17+
   - **Screenshots:** 6.7" და 6.5" iPhone (მაგ. სიმულატორიდან ან ტელეფონიდან)
   - **App Review Information → Sign-in required:** სატესტო ანგარიში (შექმენი production-ზე, მაგ. `review@…`, რამდენიმე პოსტით და მეგობრით)
   - **Notes:** „Users can report posts (⋯ → Report), block users (profile → ⋯ → Block) and delete their account (Menu → Delete account). Reports are reviewed in our admin panel within 24 hours."
5. **Add for Review → Submit**

> Apple-ის მოთხოვნები UGC აპებისთვის (Guideline 1.2) — კონტენტის რეპორტი, მომხმარებლის დაბლოკვა, მოდერაცია (ადმინ პანელი), ToS — და ანგარიშის წაშლა აპიდან (5.1.1(v)) — უკვე რეალიზებულია.

### 6.7 Google Play (Android)
1. [Play Console](https://play.google.com/console) → **Create app**
2. **⚠️ პირველი build ხელით:** EAS-ის build-ის გვერდიდან ჩამოტვირთე `.aab` → Play Console → **Testing → Internal testing → Create release** → ატვირთე. (Google API-ით ატვირთვა მხოლოდ პირველი ხელით ატვირთვის შემდეგ მუშაობს.)
3. **App content** (ყველა სავალდებულოა):
   - **Privacy policy:** `https://<დომენი>/privacy`
   - **Data safety:** Personal info (name, email, user IDs), Photos and videos, Messages, App activity → collected, not shared, encrypted in transit, **users can request deletion**
   - **Data deletion URL:** `https://<დომენი>/privacy#deletion`
   - **Content rating**, **Target audience** (13+), **Ads:** No
   - **App access:** სატესტო ანგარიში review-სთვის
4. **Store listing:** მოკლე/სრული აღწერა, აიკონი 512×512 (`public/icons/icon-512.png`), feature graphic 1024×500, screenshot-ები
5. **ავტომატური submit-ისთვის:** Google Cloud → Service account → JSON key → Play Console → **Users and permissions → Invite** → ამ service account-ს მიეცი Release-ის უფლება → JSON შეინახე `mobile/play-service-account.json` (git-ში არ მიდის). შემდეგ:
   ```bash
   npx eas-cli@latest submit -p android --latest
   ```
   (`eas.json` → track `internal`; შემდეგ Play Console-ში **Promote** → Production)

> 📌 **ახალ პირად** დეველოპერ ანგარიშებს Google ჯერ **closed testing**-ს სთხოვს (მინიმუმ 12 ტესტერი, 14 დღე) production-მდე. ორგანიზაციის ანგარიშზე ეს მოთხოვნა არ არის.

### 6.8 განახლებები
| ცვლილება | რა გავაკეთო |
|---|---|
| მხოლოდ JS/TS კოდი, სტილი, ტექსტი | **OTA update** — მომხმარებლები შემდეგ გახსნაზე იღებენ, review-ს გარეშე:<br>`npx eas-cli@latest update --channel production --message "Fix typo"` |
| ახალი native პაკეტი, `app.config.ts`-ის ცვლილება, Expo SDK-ის განახლება | `app.config.ts`-ში `version`-ის გაზრდა (`1.0.0` → `1.1.0`) → ახალი build → submit |

OTA update ვრცელდება მხოლოდ იმავე `version`-ის build-ებზე (`runtimeVersion: appVersion`) — ასე native-თან შეუთავსებელი JS ვერ მოხვდება ძველ აპში.

GitHub-იდან: **Actions → Mobile (EAS) → Run workflow** → `build` (platform, profile, submit) ან `update`.

### 6.9 ბექენდი არ საჭიროებს ცვლილებას
მობილური აპი იგივე `/api/*`-ს იყენებს: `X-Client: mobile` ჰედერით login/register ტოკენს JSON-ში აბრუნებს, შემდეგ `Authorization: Bearer`. Push ტოკენები `/api/me/push-token`-ზე რეგისტრირდება; logout/ანგარიშის წაშლა მათ აუქმებს.

---

## 7. ადმინისტრატორი

ადმინის როლი API-თ ვერ მიენიჭება (უსაფრთხოებისთვის). პირველი ადმინი:
1. დარეგისტრირდი საიტზე ჩვეულებრივ
2. Supabase → **SQL Editor**:
   ```sql
   update users set is_admin = true where email = 'you@example.com';
   ```
3. გამოდი და შედი თავიდან → პროფილის მენიუში გამოჩნდება **Admin panel** (`/admin`)

შემდეგ ადმინებს `/admin → Users`-დან ნიშნავ. პანელი: სტატისტიკა და გრაფიკები, მომხმარებლების დაბლოკვა (სესიები მყისიერად უქმდება ვებზეც და აპშიც), პოსტების წაშლა, რეპორტები.

---

## 8. გაშვებამდე — checklist

**უსაფრთხოება**
- [ ] `JWT_SECRET` და `CRON_SECRET` — შემთხვევითი, ≥32 სიმბოლო, არსად commit-ში
- [ ] `NEXT_PUBLIC_DEMO_MODE=false`, production ბაზაში seed **არ** გაშვებულა
- [ ] Supabase-ში ყველა ცხრილზე RLS ჩართულია (Table Editor)
- [ ] GitHub repository private-ა ან საიდუმლოებს არ შეიცავს

**ფუნქციონალი**
- [ ] `/api/health` → ok
- [ ] ფოტო/ვიდეოს ატვირთვა (Cloudinary), real-time (Pusher), push (ტელეფონზე)
- [ ] ხმოვანი შეტყობინება ჩატში; ზარი ორ მოწყობილობას შორის (LiveKit, 2.5)
- [ ] პაროლის აღდგენის ლინკი სწორ დომენზე მიდის (`APP_URL`)
- [ ] `/privacy` და `/terms` — `CONTACT_EMAIL` სწორია

**Store-ები**
- [ ] Bundle ID / package საბოლოოა
- [ ] `eas.json`-ში production API URL (HTTPS)
- [ ] სატესტო ანგარიში review-სთვის, კონტენტით
- [ ] Privacy policy და data deletion URL-ები შევსებულია

---

## 9. პრობლემების გადაჭრა

| სიმპტომი | მიზეზი | გამოსავალი |
|---|---|---|
| `prepared statement "s0" already exists` | `DATABASE_URL`-ს აკლია `?pgbouncer=true` | დაამატე `?pgbouncer=true&connection_limit=1` |
| `P1001: Can't reach database server` მიგრაციისას | „Direct connection" (IPv6) ან შეცდომა პაროლში | `DIRECT_URL` = **Session pooler** (5432); პაროლი URL-encode |
| Supabase უცებ არ პასუხობს | უფასო პროექტი დაპაუზდა | Dashboard → **Restore project** |
| ფორმები → `Cross-site request blocked` (403) | საიტი სხვა ჰოსტით იხსნება, ვიდრე proxy გადასცემს | `APP_URL` = ზუსტი საჯარო მისამართი; proxy-მ გადასცეს `Host`/`X-Forwarded-Host` |
| ატვირთვა → `Uploads are not configured` (503) | Cloudinary-ის ცვლადები არ არის | 2.2 → redeploy |
| მესიჯები მხოლოდ გვერდის განახლებისას ჩანს (Vercel) | Pusher არ არის კონფიგურირებული | 2.3; `NEXT_PUBLIC_*`-ის შემდეგ redeploy |
| Online წერტილი გვიან ქრება | Webhook არ არის | Pusher → Webhooks → Channel existence → `/api/pusher/webhook` |
| Google login → `redirect_uri_mismatch` | Redirect URI არ ემთხვევა | ზუსტად `https://<დომენი>/api/auth/google/callback` |
| Vercel deploy ჩავარდა cron-ის გამო | Hobby-ზე მხოლოდ დღიური cron | `vercel.json` — დღიური (უკვე ასეა) |
| აპი: `Can't reach SocialHub` | `EXPO_PUBLIC_API_URL` არასწორია / HTTP / `localhost` | `eas.json`-ში HTTPS დომენი → ახალი build (ან OTA update) |
| აპი: push არ მოდის | Expo Go, FCM key არ არის ატვირთული, ან `EAS_PROJECT_ID` ცარიელია | preview build; 6.3; 6.2 |
| აპი: გამოსვლა ყოველ გახსნაზე | ანგარიში დაბლოკილია ან `JWT_SECRET` შეიცვალა | `JWT_SECRET`-ის შეცვლა ყველა სესიას აუქმებს — ეს მოსალოდნელია |
| Docker build: `429 Too Many Requests` | Docker Hub-ის ლიმიტი | `--build-arg NODE_IMAGE=mirror.gcr.io/library/node:22-bookworm-slim` |
| Docker: კონტეინერი `unhealthy` | ბაზა მიუწვდომელია | `docker logs socialhub`; შეამოწმე `DATABASE_URL` კონტეინერის შიგნიდან (`localhost` კონტეინერში ≠ ჰოსტი) |

---

**სწრაფი მითითება — ბრძანებები**

| რა | ბრძანება |
|---|---|
| მიგრაციები production-ზე | `npx prisma migrate deploy` (`DATABASE_URL`/`DIRECT_URL`-ით) |
| ლოკალური სრული სტეკი | `docker compose --profile app up -d --build` |
| Android სატესტო APK | `cd mobile && npx eas-cli@latest build -p android --profile preview` |
| Production build-ები | `cd mobile && npx eas-cli@latest build -p all --profile production` |
| Store-ში გაგზავნა | `npx eas-cli@latest submit -p ios --latest` / `-p android --latest` |
| OTA update | `npx eas-cli@latest update --channel production --message "…"` |
