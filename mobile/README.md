# SocialHub — mobile app (Expo)

React Native app for iOS and Android, built with **Expo SDK 58** + **Expo Router**. It talks to the same Next.js backend as the website.

| | |
|---|---|
| Tabs | Home · Friends · Groups · Notifications · Menu |
| Feed | infinite scroll, pull-to-refresh, reactions (tap / hold for picker), double-tap ❤️, comments, "New posts" pill |
| Stories | gradient rings, full-screen viewer (tap, hold to pause, swipe between people, swipe down to close), likes, replies |
| Camera | new **post** or **story** straight from the camera (or gallery), profile / cover photo, photos in chat |
| Messenger | realtime messages, typing…, Seen, optimistic send, 🎤 voice messages (expo-audio) |
| Calls | 📞 voice + 📹 video calls (LiveKit, `@livekit/react-native`): incoming-call screen, mute, camera, flip, speaker — needs a new native build |
| Push | Expo Push: notifications + messages, tap opens the right screen, badge count |
| Account | privacy policy & terms, block / unblock users, report posts, **delete account** (required by both stores) |

## Run it locally

```bash
cd mobile
npm install
cp .env.example .env        # set EXPO_PUBLIC_API_URL to your computer's LAN IP, e.g. http://192.168.1.10:3000
npx expo start
```

Run the website with `npm run dev -- -H 0.0.0.0` so the phone can reach it. Open the project in **Expo Go** (scan the QR code). Camera, the feed and chat all work there; **push notifications need a development build** (`eas build --profile development`).

## How it talks to the backend

- **Auth**: the app sends `X-Client: mobile` to `/api/auth/login` and `/api/auth/register`, and gets the session JWT back in the body. It keeps the JWT in SecureStore (Keychain / Keystore) and sends `Authorization: Bearer …`. Banned or revoked tokens get a 401, which signs the user out.
- **Uploads**: each file goes straight to Cloudinary with a short-lived signature from `POST /api/upload/sign` (no server body-size limit). Without Cloudinary (local dev) it falls back to `POST /api/upload`.
- **Realtime**: uses Pusher when `EXPO_PUBLIC_PUSHER_KEY` is set (it must be on Vercel); otherwise the backend's SSE stream, read with `expo/fetch`.
- **Push**: registers the device's Expo push token at `POST /api/me/push-token`. The server sends through Expo Push (`src/lib/push.ts` in the web app).

## Scripts

`npm run typecheck` · `npm run lint` · `npm run build:android` / `build:ios` · `npm run submit:android` / `submit:ios` · `npm run update` (OTA)

Building and publishing to the stores, step by step, is in [`../DEPLOYMENT.md`](../DEPLOYMENT.md) (part 6).
