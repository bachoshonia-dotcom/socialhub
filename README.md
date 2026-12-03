# SocialHub

Facebook-ის მსგავსი სოციალური ქსელი — ვები (Next.js) + **iOS/Android აპლიკაცია (Expo)**, სრულფასოვანი ბექენდით, ადმინ პანელით და უსაფრთხოების მრავალშრიანი დაცვით.

> 🚀 **გამოქვეყნება:** ნაბიჯ-ნაბიჯ ინსტრუქცია (Supabase, Vercel, Docker, GitHub Actions, App Store / Google Play) — **[DEPLOYMENT.md](DEPLOYMENT.md)**

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS + shadcn/ui · **Supabase (PostgreSQL) + Prisma** · **JWT (jose) + HttpOnly Cookie** · bcrypt · **Zod** · Cloudinary · Zustand · SWR · **Real-time: Pusher ან ჩაშენებული SSE** · **Framer Motion** · Inter + Plus Jakarta Sans

**Mobile:** Expo SDK 58 · React Native · Expo Router · Expo Push · expo-image-picker (კამერა) · SWR · Pusher/SSE

---

## 🚀 სწრაფი გაშვება

### 1. მოთხოვნები
- Node.js 18.17+ (რეკომენდებულია 20)
- [Supabase](https://supabase.com) პროექტი (უფასო tier საკმარისია) **ან** ლოკალური PostgreSQL 14+ (`docker compose up -d`)

### 2. დამოკიდებულებები
```bash
npm install
```

### 3. გარემოს ცვლადები
```bash
cp .env.example .env
```
სავალდებულოა: `DATABASE_URL`, `DIRECT_URL`, `APP_URL`, `JWT_SECRET`. წარმოებაში ასევე `CLOUDINARY_*` და `CRON_SECRET`.
```bash
openssl rand -base64 48   # JWT_SECRET (მინ. 32 სიმბოლო)
```
ყველა ცვლადი აღწერილია `.env.example`-ში.

### 4. Supabase-ის მომზადება
1. Supabase Dashboard → **New project**
2. **Project Settings → Database → Connection string**:
   - `DATABASE_URL` — **Transaction pooler** (პორტი `6543`) და ბოლოში `?pgbouncer=true&connection_limit=1`
   - `DIRECT_URL` — **Session pooler / Direct** (პორტი `5432`) — მიგრაციებისთვის
3. (რეკომენდებული) **Database → Extensions → `pg_cron`** ჩართე: 24 საათზე ძველი stories ბაზა თავად წაშლის ყოველ 10 წუთში
4. (არასავალდებულო) `JWT_SECRET`-ად Supabase-ის **Settings → API → JWT Secret** გამოიყენე: მაშინ აპის token-ი RLS-საც (`auth.uid()`) დააკმაყოფილებს

### 5. ცხრილები, RLS და (არასავალდებულო) დემო მონაცემები
```bash
npm run db:migrate   # ქმნის ყველა ცხრილს, constraint-ს, trigger-ს და RLS პოლისს
npm run db:seed      # არასავალდებულო: 10 დემო მომხმარებელი, პოსტები, ჯგუფები, stories… (ბაზას ასუფთავებს!)
```
ან ერთად: `npm run setup`. Seed წარმოებაში გაშვებაზე უარს ამბობს (თუ `ALLOW_SEED=true` არ არის).

### 6. გაშვება
```bash
npm run dev
```
→ http://localhost:3000. დარეგისტრირდი, ან (seed-ის შემდეგ) შედი დემო ანგარიშით:

| Email | პაროლი |
|---|---|
| `demo@socialhub.com` | `password123` |

`NEXT_PUBLIC_DEMO_MODE="true"`-ით login გვერდზე „Try the demo account“ ღილაკიც გამოჩნდება. სხვა დემო მომხმარებლები: `nino@`, `luka@`, `mariam@`, `davit@`, `ana@`, `saba@`, `tamar@`, `levan@`, `elene@socialhub.com` (პაროლი იგივე).

---

## 🗄️ მონაცემთა ბაზა (Supabase / PostgreSQL)

ძირითადი ცხრილები (snake_case, UUID გასაღებები, `timestamptz`):

| ცხრილი | ველები |
|---|---|
| `users` | id, email, password_hash, first_name, last_name, avatar_url, cover_url, bio, city, job, created_at (+ hometown, education, relationship, birthday, google_id, onboarded, token_version, last_active_at) |
| `posts` | id, user_id, content, media_urls[], feeling, privacy (`public` / `friends` / `only_me`), likes_count, comments_count, created_at (+ media_type, location, group_id, page_id, shared_post_id, updated_at) |
| `comments` | id, post_id, user_id, parent_id, content, created_at |
| `likes` | id, user_id, post_id, comment_id, reaction_type — ზუსტად ერთი სამიზნე (post **ან** comment) |
| `friendships` | id, requester_id, receiver_id, status (`pending` / `accepted` / `blocked`) — წყვილი უნიკალურია მიმართულების მიუხედავად |
| `stories` | id, user_id, media_url, text, expires_at (`now() + 24h`) |
| `groups` | id, name, description, cover_url, privacy, owner_id |
| `group_members` | group_id, user_id, role (`admin` / `member`) (+ status: `active` / `pending`) |
| `messages` | id, conversation_id, sender_id, content, image_url, audio_url, audio_duration, call_id, is_read, created_at |
| `calls` | id, conversation_id, caller_id, video, status (ringing/active/ended/missed/declined), created_at, answered_at, ended_at |
| `notifications` | id, user_id, actor_id, type, post_id, is_read |

დამხმარე: `conversations`, `conversation_participants`, `post_tags`, `saved_posts`, `hidden_posts`, `reports`, `follows`, `story_views`, `listings`, `pages`, `page_follows`, `events`, `event_responses`, `password_reset_tokens`.

- `likes_count` / `comments_count` ავტომატურად ითვლება **DB trigger-ებით**
- CHECK constraint-ები: enum მნიშვნელობები, ტექსტის სიგრძე, email lowercase, ფასი ≥ 0, არ შეიძლება საკუთარ თავთან მეგობრობა
- მიგრაციები: `prisma/migrations/*/migration.sql`

---

## 🔐 უსაფრთხოება

| მოთხოვნა | რეალიზაცია |
|---|---|
| **JWT + HttpOnly Cookie** | `jose` HS256 token, cookie `sh_session`: `HttpOnly`, `SameSite=Lax`, `Secure` (prod), 7 დღე. JavaScript-ს მასზე წვდომა არ აქვს. Middleware (Edge) ამოწმებს ხელმოწერას/ვადას, route handler-ები კი `token_version`-ს ბაზაში — პაროლის აღდგენისას ყველა ძველი სესია უქმდება |
| **bcrypt** | პაროლები ინახება `bcrypt`-ით (cost 12). ლოგინისას არარსებულ email-ზეც სრულდება hash-ის შედარება (timing-ით მომხმარებლის გამოცნობა შეუძლებელია) |
| **RLS Supabase-ში** | RLS ჩართულია **ყველა** ცხრილზე. პოლისები `auth.uid()`-ზეა დაფუძნებული: პოსტს ხედავ მხოლოდ თუ `app_private.can_view_post()` ნებას რთავს; შეტყობინებებს — მხოლოდ საკუთარს; მესიჯებს — მხოლოდ საუბრის მონაწილე; stories — მხოლოდ საკუთარს და მეგობრების (ვადაგაუსულს). `anon` როლს არაფერზე აქვს წვდომა. `users.password_hash`, `google_id`, `token_version` სვეტური GRANT-ებით დახურულია |
| **friends-only პოსტები** | ხედავს მხოლოდ ავტორი და მისი **ავტორიზებული** მეგობრები; `only_me` — მხოლოდ ავტორი. ერთი და იგივე წესი მოქმედებს ბაზაში (RLS) და API-ში (`src/lib/privacy.ts` → feed, ცალკე პოსტი, like, კომენტარი, share, ძიება, პროფილი, ფოტოები). დამალულ პოსტზე API აბრუნებს 404-ს (არსებობაც არ ჟონავს). დაბლოკილი მომხმარებლები ერთმანეთს ვერ ხედავენ |
| **Zod ვალიდაცია** | ყველა request body / query პარამეტრი მოწმდება Zod სქემებით (`src/lib/validation.ts`) → `400` შეცდომის დეტალებით. ID-ები მოწმდება UUID-ად, URL-ები მხოლოდ `https://` |
| დამატებით | CSRF დაცვა (Origin შემოწმება + SameSite), rate limiting (login/register/reset/upload), ფაილის ტიპის/ზომის whitelist, Google OAuth `state` + PKCE, password reset token ინახება მხოლოდ sha256 hash-ად (1 სთ, ერთჯერადი), seed წარმოებაში დაბლოკილია |

> **როგორ მუშაობს RLS აპთან ერთად:** Next.js სერვერი ბაზას Prisma-თი უკავშირდება (table owner), ამიტომ API-ში იგივე წესები `privacy.ts`-შია დუბლირებული. RLS დამატებითი დაცვის ფენაა: თუ ვინმე ბაზას პირდაპირ Supabase Data API-ით / `supabase-js`-ით მიმართავს, პოლისები იგივე შედეგს იძლევა.

---

## 🔌 API

ყველა endpoint (გარდა `/api/auth/*`-ისა) მოითხოვს ავტორიზებულ სესიას, წინააღმდეგ შემთხვევაში → `401`. შეცდომის ფორმატი: `{ "error": "...", "issues"?: [...] }`.

| Endpoint | მეთოდი | აღწერა |
|---|---|---|
| `/api/auth/register` | POST | `{ firstName, lastName, email, password }` → ქმნის ანგარიშს და სესიას |
| `/api/auth/login` | POST | `{ email, password }` → HttpOnly cookie |
| `/api/auth/logout` | POST | სესიის დასრულება |
| `/api/auth/forgot-password` · `/reset-password` | POST | პაროლის აღდგენა |
| `/api/auth/google` | GET | Google OAuth |
| `/api/me` | GET / PATCH | ჩემი პროფილი / რედაქტირება |
| `/api/posts` | GET | Feed, cursor pagination: `?cursor=&limit=&type=feed\|saved\|reels\|memories\|photos\|videos\|groups&userId=&groupId=&pageId=` → `{ items, nextCursor }` |
| `/api/posts` | POST | პოსტის შექმნა `{ content, mediaUrls, privacy, feeling, location, groupId, pageId, sharedPostId, taggedIds }` |
| `/api/posts?id=` · `/api/posts/[id]` | DELETE | წაშლა (ავტორი / ჯგუფის admin / page-ის მფლობელი) |
| `/api/posts/[id]` | GET / PATCH | ერთი პოსტი / რედაქტირება (privacy-ს ჩათვლით) |
| `/api/posts/[id]/like` | POST / DELETE | რეაქცია `{ reactionType: LIKE\|LOVE\|HAHA\|WOW\|SAD\|ANGRY }` / მოხსნა |
| `/api/posts/[id]/comment` | GET / POST | კომენტარები (nested) / დამატება `{ content, parentId? }` |
| `/api/posts/[id]/action` | POST | `save` / `hide` / `report` |
| `/api/comments/[id]` · `/like` | PATCH / DELETE / POST | კომენტარის რედაქტირება, წაშლა, like |
| `/api/friends/request` | POST / DELETE | მოთხოვნის გაგზავნა / გაუქმება `{ userId }` |
| `/api/friends/accept` · `/decline` · `/remove` | POST | მიღება / უარყოფა / unfriend |
| `/api/friends/block` · `/follow` | POST / DELETE | block/unblock, follow/unfollow |
| `/api/friends/list` | GET | `?tab=all\|received\|sent\|suggestions\|blocked` |
| `/api/stories` | GET / POST | მეგობრების + ჩემი აქტიური stories / შექმნა (ვადა 24 სთ) |
| `/api/stories/[id]` | POST / DELETE | view / like / reply · წაშლა |
| `/api/messages` | GET | ისტორია: `?conversationId=&before=&limit=` → `{ items, nextBefore }` |
| `/api/messages` | POST | გაგზავნა `{ conversationId \| recipientId, content, imageUrl?, audioUrl?, audioDuration? }` |
| `/api/calls` | GET / POST | ზარები ჩართულია? + შემომავალი ზარები · დარეკვა `{ conversationId, video }` → `{ call, join }` (LiveKit token) |
| `/api/calls/:id/accept` · `/decline` · `/end` | POST | მიღება (→ LiveKit token) · უარყოფა · გათიშვა (ჩატში ზარის ჩანაწერი იწერება) |
| `/api/conversations` (+ `/[id]`, `/[id]/read`, `/[id]/typing`) | GET / POST | საუბრების სია, ჯგუფური ჩატი, წაკითხულად მონიშვნა (`is_read`), typing |
| `/api/notifications` | GET / PATCH | სია (`?filter=unread`) / წაკითხულად მონიშვნა (`{ ids? }` — ცარიელი = ყველა) |
| `/api/notifications/[id]` | PATCH / DELETE | ერთის მონიშვნა / წაშლა |
| `/api/upload` | POST | `multipart/form-data` `files` → Cloudinary → `{ urls }` (JPG/PNG/GIF/WebP/AVIF ≤10MB, MP4/WebM/MOV ≤100MB) |
| `/api/cron/cleanup` | GET | ვადაგასული stories-ის წაშლა (`Authorization: Bearer $CRON_SECRET`; Vercel Cron — `vercel.json`) |
| სხვა | | `/api/users/[id]`, `/api/search`, `/api/sidebar`, `/api/groups/*`, `/api/listings/*`, `/api/pages/*`, `/api/events/*`, `/api/pusher/auth`, `/api/me/heartbeat` |

### Stories-ის 24-საათიანი წაშლა — სამი დონე
1. **pg_cron** (Supabase) — `app_private.delete_expired_stories()` ყოველ 10 წუთში
2. **Vercel Cron** → `/api/cron/cleanup` დღეში ერთხელ (Hobby გეგმის ლიმიტი; Pro-ზე `vercel.json`-ში შეგიძლია `0 * * * *`)
3. `GET /api/stories` ვადაგასულებს კითხვისას შლის; ვადაგასული story არც RLS-ით და არც API-ით არ ჩანს

---

## ⚙️ ინტეგრაციები

### Google Login
1. [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → Credentials → **OAuth client ID** (Web application)
2. Authorized redirect URI: `{APP_URL}/api/auth/google/callback`
3. `.env`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — ღილაკი ავტომატურად გამოჩნდება

### Cloudinary (სურათები / ვიდეოები)
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. წარმოებაში სავალდებულოა; დეველოპმენტში მის გარეშე ფაილები `public/uploads/`-ში ინახება.

### Pusher (real-time)
`PUSHER_APP_ID`, `PUSHER_SECRET`, `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` — დეტალები ქვემოთ, **⚡ Real-time** სექციაში.

### პაროლის აღდგენა
`/api/auth/forgot-password` ქმნის ერთჯერად ბმულს (1 სთ). დეველოპმენტში ბმული კონსოლში იბეჭდება და UI-შიც ჩანს; წარმოებისთვის `src/app/api/auth/forgot-password/route.ts`-ში email პროვაიდერი (Resend, SendGrid…) მიაერთე.

---

## ✨ ფუნქციონალი

| მოდული | რა მუშაობს |
|---|---|
| **Auth** | რეგისტრაცია, ლოგინი (email/პაროლი + Google), პაროლის აღდგენა, 3-ნაბიჯიანი onboarding (სახელი, პროფილის/ქავერ ფოტო, ბიო, ქალაქი, სამსახური, დაბადების დღე) |
| **Layout** | 3-სვეტიანი Home: მარცხენა მენიუ + shortcuts, Feed, მარჯვენა Sponsored (რეალური Page-ები, რომლებსაც ჯერ არ მიჰყვები) / Birthdays / Contacts (online სტატუსით) / Group conversations. Navbar: search, 5 tab, Create მენიუ, Messenger, Notifications, Profile dropdown |
| **Posts** | **აუდიტორია: Public / Friends / Only me**, ტექსტი, მრავალი ფოტო/ვიდეო, Feeling/Activity, Check-in, მეგობრების მონიშვნა (tag), ჯგუფში ან Page-ის სახელით დაპოსტვა. ფოტოების grid (1–5+) და lightbox. 6 რეაქცია (hover / long-press), კომენტარები nested replies-ით, კომენტარის like, რედაქტირება და წაშლა. Edit / Delete / Save / Hide / Report / Share (feed-ში ან Messenger-ში) / Copy link, infinite scroll |
| **Stories** | Carousel, ფოტო story ფილტრებით + ტექსტი და ფერები, ტექსტური story ფონებით. 24 საათში ავტომატურად იშლება. Fullscreen viewer progress bar-ით, pause-ით, keyboard ნავიგაციით, like-ით, reply-ით (Messenger-ში მიდის), სწრაფი რეაქციებით. საკუთარ story-ზე ნახვების რაოდენობა და წაშლა |
| **Profile** | Cover + avatar (პირდაპირ ატვირთვა), Edit Profile, ტაბები Posts / About / Friends / Photos / Videos, Intro, Photos grid, Friends preview. სხვის პროფილზე: Add friend, Message, Follow, Block |
| **Friends** | მიღებული / გაგზავნილი მოთხოვნები, People You May Know (საერთო მეგობრების მიხედვით), Add / Accept / Decline / Cancel / Unfriend / Block / Unblock / Follow |
| **Groups** | შექმნა (Public/Private, ქავერი), ჯგუფის feed, Join/Leave, private ჯგუფში მოთხოვნები, წევრების სია, Admin პანელი (approve / decline, admin-ად დანიშვნა, წევრის წაშლა, პარამეტრების რედაქტირება, ჯგუფის წაშლა) |
| **Messenger** | მცურავი ჩატის ფანჯრები (მაქს. 3, minimize-ით bubble-ად), ცალკე `/messages` გვერდი, ჯგუფური ჩატი, **ცოცხალი** მესიჯები, typing indicator, online წერტილი, Seen / Sent, unread badge, emoji picker, ფოტოს გაგზავნა, 👍 სწრაფი გაგზავნა, **🎤 ხმოვანი შეტყობინებები**, **📞 ხმოვანი და 📹 ვიდეო ზარები** (LiveKit; საიტი ↔ აპი, შემომავალი ზარის ფანჯარა, mute / კამერა / კამერის გადართვა, ზარის ჩანაწერები „Call back“ ღილაკით) |
| **Notifications** | Bell dropdown All/Unread ფილტრით, ცალკე გვერდი. რეაქცია, კომენტარი, reply, მეგობრობა, tag, follow, share, ჯგუფი, story, event. Mark as read (ცალკე ან ყველა). **მყისიერი toast + Bell-ის რიცხვი** |
| **Search** | Live dropdown navbar-ში, `/search` გვერდი ფილტრებით (All / Posts / People / Groups / Pages + ქალაქის ფილტრი) |
| **Marketplace** | განცხადების დამატება (ფოტოები, ფასი, კატეგორია, მდგომარეობა, ლოკაცია), კატეგორიები, ძიება, ფასის ფილტრი, დეტალების გვერდი, „Message seller“, Mark sold / Delete |
| **Pages** | შექმნა, Follow, Like, Page-ის სახელით პოსტები |
| **Events** | შექმნა, Going / Interested, ტაბები Upcoming / Your events / Hosting / Past, სტუმრების სია |
| **Watch / Reels** | ვერტიკალური snap-scroll ვიდეო feed, autoplay ხილვადობისას, mute, like / comment / share |
| **Memories / Saved** | ერთ წელზე ძველი პოსტები / შენახული პოსტები |
| **Gaming** | Tic-Tac-Toe CPU-ს წინააღმდეგ და Memory Match |
| **Dark Mode** | Profile dropdown-ში ან Menu-ში, ავტომატურად სისტემის მიხედვითაც |
| **Mobile** | Bottom navigation (Home, Friends, Create, Watch, Alerts, Menu), ადაპტირებული ყველა გვერდი, ჩატი მობილურზე სრულ ეკრანზე |

---

## 🎨 დიზაინ სისტემა

| ტოკენი | მნიშვნელობა |
|---|---|
| Primary | `#1877F2` (+ `brand-gradient`: ლურჯი → იისფერი, მთავარ ღილაკებზე) |
| ფონი | Light `#F0F2F5` · Dark `#18191A` (ქარდები `#FFFFFF` / `#242526`) |
| შრიფტები | **Inter** (ტექსტი) · **Plus Jakarta Sans** (სათაურები, `font-display`) — npm-ით (`@fontsource-variable/*`), build-ს ინტერნეტი არ სჭირდება |
| ქარდები | `.card` — `rounded-2xl`, `shadow-soft`, hover-ზე 2px-ით აწევა + `shadow-lift` (მხოლოდ მაუსის მოწყობილობებზე). დიდი კონტეინერებისთვის `.card-static` |
| ღილაკები | `rounded-full`, smooth transition, hover-ზე მსუბუქი აწევა/glow, დაჭერისას `scale(0.96)`. ვარიანტები: default, gradient, secondary, soft, outline, ghost |
| Glass | `.glass` — ნახევრად გამჭვირვალე ფონი + `backdrop-blur` (navbar, mobile nav, reaction picker) |
| Skeleton | `.shimmer` — „სინათლის ზოლი“ კაშკაშის ნაცვლად; PostSkeleton ზუსტად PostCard-ის ფორმისაა |

**ანიმაციები (Framer Motion):** Like-ზე გულების/ნაწილაკების აფეთქება (`components/motion/burst.tsx`), ფოტოზე ორმაგი შეხება → ❤️ Love დიდი გულით, reaction picker spring-ით, პოსტების თანმიმდევრული გამოჩენა, „New post“ ღილაკი, Navbar-ისა და პროფილის ტაბების მცურავი ინდიკატორი (`layoutId`), ტაბის შიგთავსის გადასვლა, Stories-ის რგოლები. `prefers-reduced-motion` პატივდებულია.

**Stories:** Instagram-ის სტილის გრადიენტული რგოლები (ნანახი — ნაცრისფერი), hover-ზე ფოტოს zoom და რგოლის ტრიალი. Viewer-ში: swipe მარცხნივ/მარჯვნივ — შემდეგი/წინა ადამიანი, swipe ქვემოთ — დახურვა, თითის დაჭერა — პაუზა, tap — შემდეგი/წინა story.

**Mobile:** მცურავი glass Bottom Navigation (Home, Friends, ＋, Watch, Menu; scroll-ზე იმალება), Bell ზედა ზოლში, **Pull-to-refresh** (feed, profile, groups, friends, notifications…).

**Empty States:** ორიგინალური SVG ილუსტრაციები (`components/shared/illustrations.tsx` — friends, feed, notifications, messages, search, photos, groups, events, market, locked, error, saved, video, done) + მოქმედების ღილაკი, მაგ. „Find friends“.

---

## ⚡ Real-time

ყველაფერი ცოცხლად, გვერდის განახლების გარეშე — როგორც ფეისბუქში:

| ფუნქცია | როგორ მუშაობს |
|---|---|
| **მესიჯები** | გაგზავნისთანავე ჩნდება მეორე მხარეს (ლოკალური ტესტში ~30–70ms). Desktop-ზე მიმღებს ჩატის ფანჯარა ავტომატურად ეხსნება, მობილურზე / `/messages`-ზე toast ჩნდება. გამგზავნთან მესიჯი optimistic-ად ჩნდება და `clientId`-ით ემთხვევა სერვერის პასუხს (დუბლიკატის გარეშე) |
| **Typing...** | კლავიშზე დაჭერისას (მაქს. 1-ჯერ 2 წამში, rate limited) → „•••“ bubble მეორე მხარეს, 4 წამის შემდეგ ქრება ან მესიჯის მოსვლისთანავე |
| **Online / Offline** | მწვანე წერტილი Contacts-ში, ჩატის header-ში („Active now“ / „Active 5m ago“) და პროფილზე. დეტალები ქვემოთ |
| **Seen** | ჩატი რეალურად ხილვადია (tab აქტიურია) → `read` event → გამგზავნთან „Sent“ იცვლება მნახველის პატარა ავატარით |
| **Badge-ები** | Messenger-ის წითელი რიცხვი (წაუკითხავი საუბრები), Bell (წაუკითხავი შეტყობინებები), Friends (მოთხოვნები) — ყველა ცოცხლად ახლდება |
| **Notifications** | Like / reaction, comment, reply, friend request / accept, tag, share, follow... → Bell-ზე რიცხვი მაშინვე + toast ეკრანის კუთხეში (ავატარი + ტიპის აიკონი; დაჭერით გადადის პოსტზე და read-ად ნიშნავს) |
| **Feed** | ახალი პოსტი → feed-ის თავში „↑ New post“ / „3 new posts“ ღილაკი ავტორების ავატარებით; დაჭერისას feed ახლდება და ზემოთ ასქროლავს. ჯგუფის გვერდზე — მხოლოდ იმ ჯგუფის პოსტები |

### არქიტექტურა: ერთი API, ორი transport

```
Route handler (like, comment, message…) ──► publish(channels, event, data)   src/lib/realtime.ts
                                               │
                    PUSHER_* დაყენებულია?  ────┤
                    კი ─► Pusher (private-* არხები, /api/pusher/auth)     ← production / Vercel
                    არა ─► ჩაშენებული SSE (/api/realtime/stream)          ← local dev / ერთი სერვერი
                                               │
Browser: subscribe(channel, handler)  src/lib/realtime-client.ts  →  <RealtimeProvider> (badges, toasts, presence, feed pill)
                                                                   →  MessageThread (message / typing / read)
```

- **Pusher** — production-ისთვის (Vercel serverless). უფასო გეგმა საკმარისია დასაწყებად.
- **SSE fallback** — არანაირი კონფიგურაცია; `npm run dev` და ყველაფერი მუშაობს. კავშირები სერვერის მეხსიერებაშია, ამიტომ **მუშაობს მხოლოდ ერთ ინსტანსზე** (`next start`, Docker, VPS). Vercel-ზე აუცილებლად დააყენე Pusher.
- რატომ არა Supabase Realtime? ავტორიზაცია HttpOnly cookie-შია (JS-ს ტოკენზე წვდომა არ აქვს — XSS დაცვა), supabase-js-ს კი Realtime-ისთვის ტოკენი ბრაუზერში სჭირდება. Pusher-ის private არხები ავტორიზაციას ჩვენს სერვერზე (cookie-ით) აკეთებს.

### არხები და უსაფრთხოება

| არხი | ვინ უსმენს | events |
|---|---|---|
| `private-user-{id}` | მხოლოდ თავად მომხმარებელი | `notification`, `notifications:read`, `message` (badge / toast / ჩატის გახსნა), `read`, `friends`, `presence`, `feed:new` |
| `private-conversation-{id}` | მხოლოდ საუბრის მონაწილეები | `message`, `typing`, `read` |

`canSubscribe()` ამოწმებს ორივე transport-ზე (Pusher auth და SSE subscribe). `feed:new` იგზავნება **მხოლოდ მათთან, ვისაც პოსტის ნახვის უფლება აქვს** (friends-only → მხოლოდ მეგობრებს, ჯგუფის პოსტი → წევრებს, Page → follower-ებს, Only me → არავის), ასე რომ event პრივატულ პოსტს არ ამხელს. Event შეიცავს მხოლოდ id-ს და ავტორს — პოსტი თავად privacy-შემოწმებული API-თ იტვირთება.

### Online სტატუსის მოდელი

1. ბრაუზერი ყოველ 25 წამში აგზავნის heartbeat-ს (`POST /api/me/heartbeat`), მხოლოდ ხილულ tab-ში
2. სერვერი `presence: online`-ს მეგობრებს **მხოლოდ offline → online გადასვლისას** აგზავნის (არა ყოველ heartbeat-ზე)
3. Offline: tab-ის დახურვისას `sendBeacon('/api/me/offline')` (თუ სხვა tab ღიაა — არა); SSE-ზე კავშირის გაწყვეტიდან 5 წამში, თუ მომხმარებელს სხვა კავშირი აღარ აქვს; Pusher-ზე — `channel_vacated` webhook-ით
4. ზედა ზღვარი: თუ ბრაუზერი უბრალოდ „მოკვდა“, წერტილი 90 წამში მაინც ქრება (`last_active_at`)
5. Offline event-ს კლიენტი 6 წამით აყოვნებს — გვერდზე გადასვლისას წერტილი არ „ციმციმებს“

### Pusher-ის დაყენება

1. [pusher.com](https://pusher.com) → Channels → Create app (cluster, მაგ. `eu`)
2. App Keys → `.env`: `PUSHER_APP_ID`, `PUSHER_SECRET`, `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER`
3. App Settings → **Client events** დატოვე გამორთული (არ გვჭირდება — typing სერვერით გადის, rate limit-ით)
4. (რეკომენდებული) Webhooks → **Channel existence** → `https://<შენი-დომენი>/api/pusher/webhook` — tab-ის „ავარიული“ დახურვისას offline სტატუსი მყისიერად. Webhook ხელმოწერა (HMAC) მოწმდება
5. გადატვირთე სერვერი — UI ავტომატურად Pusher-ზე გადაერთვება

### გადამოწმება

Playwright-ით, ორ ბრაუზერში (Giorgi ↔ Nino), SSE transport-ზე: online წერტილი ჩნდება ~0.2 წამში და ქრება tab-ის დახურვიდან ~11 წამში; მესიჯი ~30–70ms; typing ~0.3s; Seen; Messenger badge; like და friend request toast + Bell; „New post“ ღილაკი; friends-only პოსტი არა-მეგობართან **არ** ჩნდება.

---

## 📁 სტრუქტურა

```
socialhub/
├── prisma/
│   ├── schema.prisma          # მოდელები (@map → snake_case ცხრილები)
│   ├── migrations/            # init + supabase_security (constraints, triggers, RLS, pg_cron) + fixes
│   └── seed.ts                # არასავალდებულო დემო მონაცემები
├── src/
│   ├── middleware.ts          # JWT შემოწმება (Edge), 401 / redirect, onboarding, CSRF
│   ├── app/
│   │   ├── (auth)/  onboarding/  (main)/…   # გვერდები
│   │   └── api/
│   │       ├── auth/ (register, login, logout, google, forgot-password, reset-password)
│   │       ├── posts/ ([id], [id]/like, [id]/comment, [id]/action)  comments/
│   │       ├── friends/ (request, accept, decline, remove, block, follow, list)
│   │       ├── stories/  messages/  conversations/  notifications/  upload/
│   │       ├── users/  groups/  search/  sidebar/  listings/  pages/  events/
│   │       └── pusher/auth  pusher/webhook  realtime/stream  realtime/subscribe  cron/cleanup  me/ (heartbeat, offline, badges)
│   ├── lib/
│   │   ├── jwt.ts             # sign/verify (jose)
│   │   ├── auth.ts            # bcrypt, სესიის cookie, getUserId (token_version)
│   │   ├── api.ts             # route() wrapper, შეცდომები, body()/query() Zod-ით
│   │   ├── validation.ts      # ყველა Zod სქემა
│   │   ├── privacy.ts         # ვინ რას ხედავს (RLS-ის სარკე)
│   │   ├── queries.ts  posts.ts  friends.ts  chat.ts  notify.ts  realtime.ts (publish, Pusher/SSE)  realtime-client.ts  live.ts (presence, feed:new, badges)  rate-limit.ts
│   ├── components/  hooks/  stores/  types/
├── mobile/                    # 📱 Expo აპი (iOS / Android) — იხ. mobile/README.md
│   ├── src/app/               # ეკრანები (Expo Router): (tabs)/, compose, story/, messages/, profile/…
│   ├── src/lib/               # api (Bearer), auth, realtime, push, pick (კამერა)
│   ├── app.config.ts  eas.json
├── .github/workflows/         # ci.yml · deploy.yml (Supabase → Vercel → GHCR) · mobile.yml (EAS)
├── Dockerfile  docker-entrypoint.sh  .dockerignore
├── vercel.json                # Cron: /api/cron/cleanup
├── docker-compose.yml         # PostgreSQL (+ `--profile app` — მთელი აპი Docker-ში)
├── DEPLOYMENT.md              # გამოქვეყნების სრული გზამკვლევი
└── .env.example
```

---

## 📜 სკრიპტები

| ბრძანება | აღწერა |
|---|---|
| `npm run dev` | დეველოპმენტ სერვერი |
| `npm run build` / `npm start` | პროდაქშენ build / გაშვება |
| `npm run db:migrate` | მიგრაციების გაშვება (ცხრილები + RLS) |
| `npm run db:seed` | დემო მონაცემები (არსებულს შლის!) |
| `npm run setup` | `db:migrate` + `db:seed` |
| `npm run db:reset` | ბაზის სრული reset + მიგრაციები + seed |
| `npm run db:studio` | Prisma Studio |

---

## 📱 მობილური აპლიკაცია

`mobile/` — Expo (React Native) აპი იგივე API-ზე: Feed, Stories, პროფილი, Messenger (real-time), შეტყობინებები, ქვედა ტაბები (Home · Friends · Groups · Notifications · Menu), Expo Push, პოსტი/Story პირდაპირ კამერიდან.

```bash
cd mobile && npm install
cp .env.example .env        # EXPO_PUBLIC_API_URL=http://<შენი-კომპიუტერის-IP>:3000
npx expo start
```

მობილური აპი ავტორიზდება `Authorization: Bearer` ტოკენით (SecureStore), ვები — HttpOnly cookie-თ. დეტალები: [mobile/README.md](mobile/README.md), გამოქვეყნება: [DEPLOYMENT.md → ნაწილი 3](DEPLOYMENT.md).

## 🛡️ ადმინ პანელი — `/admin`

მხოლოდ `is_admin = true` მომხმარებლისთვის (სხვებისთვის 404, შემოწმება ყოველ მოთხოვნაზე ბაზიდან). ჩანართები: **Overview** (KPI + გრაფიკები: ახალი მომხმარებლები / პოსტები დღეების მიხედვით), **Users** (ძებნა, დაბლოკვა/აღდგენა — სესიები მყისიერად უქმდება, ადმინის როლი), **Posts** (მოდერაცია/წაშლა), **Reports** (საჩივრები: დახურვა ან პოსტის წაშლა). დემოში: `admin@socialhub.com` / `password123`.

## 🔎 SEO და წარმადობა

- Metadata API: title template, description, **Open Graph + Twitter card** (გენერირებული 1200×630 სურათი — `opengraph-image.tsx`), canonical, `robots.txt`, `sitemap.xml`, PWA `manifest.webmanifest` + აიკონები
- სურათები: Cloudinary `f_auto,q_auto,w_…` + `srcset`/`sizes`, `loading="lazy"`, `decoding="async"`, LCP-სურათებზე `fetchpriority="high"`; ატვირთვისას ორიგინალი ≤2560px
- ატვირთვა პირდაპირ Cloudinary-ზე (ხელმოწერილი, `/api/upload/sign`) — სერვერზე არ გადის, Vercel-ის 4.5MB ლიმიტი არ მოქმედებს
- Lazy-loaded დიალოგები (`next/dynamic`) და Framer Motion-ის `LazyMotion` — მთავარი გვერდის First Load JS **220 kB → 190 kB**
- უსაფრთხოების ჰედერები (HSTS, X-Frame-Options, nosniff, Referrer/Permissions-Policy), `poweredByHeader: false`

---

## 🌐 Deploy

მოკლედ: **Supabase** (ბაზა) → **Cloudinary** + **Pusher** → **Vercel** ან **Render** (`render.yaml` Blueprint) (env ცვლადები) → `prisma migrate deploy` → **EAS** (მობილური). ალტერნატივა — **Docker** (`Dockerfile`, `docker compose --profile app up`). CI/CD — `.github/workflows/`.

სრული, ნაბიჯ-ნაბიჯ ინსტრუქცია: **[DEPLOYMENT.md](DEPLOYMENT.md)**
