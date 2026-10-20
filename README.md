# VINI — Read. Listen. Understand.

A US-focused news prototype for **iPhone and Android**, built with React Native and Expo. Includes a responsive web development target using the same app code.

## Start here

1. Install Node.js 22.13 or newer (Node 24 recommended).
2. Unzip this project, open a terminal in its `vini` folder, and run:

```sh
npm ci
npm run web
```

## Open it on a phone with Expo Go

This is the same React Native app on Android and iPhone; it does not need to be wrapped in a website to run on a phone.

1. Install **Expo Go** from Google Play or the iOS App Store. Use a version compatible with this project's **Expo SDK 57**.
2. In the project folder on your computer, run `npm start`.
3. Keep the terminal running and connect your phone and computer to the same Wi-Fi network.
4. Scan the QR code shown in the terminal: use the Camera app on iPhone, or Expo Go's QR scanner on Android. On iPhone, sign in to the same Expo account in Expo Go and the CLI if prompted.

If your network blocks device-to-computer connections, stop the server and run `npx expo start --tunnel`, then scan its QR code. Tunnel mode can reload more slowly.

Expo Go runs the app during development; the computer's development server must stay running. This ZIP is source code, not a standalone installable APK or IPA. Use the EAS build instructions below when you need an app package that can be installed without Expo Go.

## Prebuilt browser preview

The ZIP includes `dist/`, a prebuilt preview of this same app. With Python 3 installed, run `npm run preview` and open http://localhost:8080. This is a local development preview, not a hosted website.

## What works

- One-card swipe feed: swipe up/down for next/previous; no continuous feed scrolling. Short gestures cancel. Arrow buttons offer accessible alternatives.
- Read full story opens longer text separately.
- Discover topics and search the sample collection.
- Save/unsave stories; saved IDs and selected city persist locally.
- City chooser with Chicago local content and national sample stories.
- Device text-to-speech with stop controls.
- Native sharing and background-source links.
- Ask VINI modal with clearly labeled, prewritten sample explanations.
- Optional real AI answers through the Node.js backend or Java Spring Boot backend.
- Live US headlines from NewsAPI.org and NewsData.io through the backend (after setting server-only API keys).
- Supabase email/password accounts with email verification, password recovery, and Google/Apple sign-in (after provider setup).
- iOS/Android configuration and EAS build profiles.

## Configure sign-in and account storage

VINI uses **Supabase Auth** for email/password accounts and OAuth. Supabase stores account identities in its managed `auth.users` schema and securely hashes passwords; the app never saves or reads a user's raw password. The client uses only the project's public URL and publishable key. Never put a Supabase service-role/secret key in the app or in an `EXPO_PUBLIC_*` variable.

1. Create a Supabase project.
2. In **Project Settings → API**, copy the Project URL and publishable key. Copy `.env.example` to `.env` and set:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
   ```

   Restart Expo after changing environment variables. For EAS cloud builds, add these same two public values to the EAS environment used by the build.
3. In the Supabase SQL Editor, run [`supabase/migrations/202606280001_profiles.sql`](./supabase/migrations/202606280001_profiles.sql). It creates a minimal `public.profiles` table for display names, creates a profile for new accounts, and restricts profile reads/updates with row-level security. Authentication credentials remain in `auth.users`, not `public.profiles`.
4. In **Authentication → Providers → Email**, enable email/password and require email confirmations. Configure SMTP for production so confirmation and recovery messages are deliverable.
5. In **Authentication → URL Configuration**, add `vini://auth/callback` to the allowed redirect URLs. For Expo Go, also allow the exact `exp://.../--/auth/callback` URL generated for your current LAN or tunnel session; development URLs can change when the network/session changes. For web, allow the local Expo URL you use (for example `http://localhost:8081/auth/callback`) and your deployed app URL.
6. To enable Google, configure the Google provider in Supabase with OAuth credentials from Google Cloud. Add Supabase's callback URL (`https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`) as an authorized redirect URI in Google Cloud. To enable Apple, configure the Apple provider in Supabase using the identifiers and signing credentials required by Apple. Provider credentials belong in the provider dashboards, never in this repository. OAuth buttons will return a clear error until the provider is enabled.

Email sign-up sends a confirmation link; the user must verify before signing in. Password reset links return to the app and open the new-password form. Accounts and OAuth identities are managed by Supabase; VINI's existing bookmarks and city preference remain local to each device. The included Java backend does not store or authenticate these accounts.

## Java backend

The Java API implements the same `/health`, `/ask`, and `/news` endpoints as the original Node.js API. Both use the shared `src/stories.json`; choose either backend by pointing `EXPO_PUBLIC_API_URL` to its address. Java 21 and Maven are required.

Run the Java API locally from the project folder:

```sh
mvn -f server-java/pom.xml spring-boot:run
```

By default, it listens on `http://localhost:8787` and returns a clear `503` for free-form AI questions until `OPENAI_API_KEY` and `OPENAI_MODEL` are configured. Built-in sample explanations do not require these variables. To connect a physical phone, set `HOST=0.0.0.0` and point `EXPO_PUBLIC_API_URL` at your computer's LAN address, then restart Expo.

The original Node.js API remains available with `npm run api`.

### Docker

Build and run the Java backend:

```sh
docker compose up --build
```

The API is available at `http://localhost:8787`. Optional `OPENAI_API_KEY` and `OPENAI_MODEL` values can be supplied through your shell environment or an untracked `.env` file. Never commit API keys.

### Local Kubernetes

The manifests in `k8s/` create a single API pod and an internal ClusterIP service. Build and load the image into your local cluster first (for example, `kind load docker-image vini-api:local` or `minikube image load vini-api:local`), then apply the manifests:

```sh
docker build -f server-java/Dockerfile -t vini-api:local .
kubectl apply -f k8s/vini-api.yaml
kubectl port-forward service/vini-api 8787:8787
```

Keep the port-forward running. The API is then reachable from the development computer at `http://localhost:8787`. A phone needs a reachable computer/cluster address and matching `EXPO_PUBLIC_API_URL`. For AI, create a Kubernetes Secret named `vini-api-secrets` with the `OPENAI_API_KEY` key and set `OPENAI_MODEL` in the `vini-api-config` ConfigMap. Do not put credentials directly in the YAML.

## Connect real AI (optional)

For any backend, set `OPENAI_API_KEY` and `OPENAI_MODEL` on the server. Choose a model available to your account that supports the Responses API; provider usage may incur charges. Set `EXPO_PUBLIC_API_URL` to the API address reachable by your device (for a local web session, `http://localhost:8787`). Open a story, tap **Ask VINI**, enter a question, and send.

The server sends only the selected sample text and question to OpenAI. It does not browse, retrieve fresh reports, or verify current facts. It returns the background reference alongside its answer. Built-in explanation buttons remain prewritten even when live AI is connected. A device may require an HTTPS backend for network policy compatibility.

**The API is for development:** do not expose it publicly without authentication, per-user quotas, durable rate limiting, HTTPS, monitoring, and privacy controls. CORS and its in-memory IP limit are not authentication. Never place provider keys in `EXPO_PUBLIC_*` variables. `.env` is ignored by Git.

## Connect live headlines

VINI requests US top headlines from the backend's `/news` endpoint and merges NewsAPI.org and NewsData.io results when both providers are configured. Headlines are interleaved and deduplicated by article URL. The **For you**, Technology, Business, Science, Sports, and Culture tabs map to each provider's categories. Local remains an illustrative sample because the providers' country/category headlines do not provide city-level coverage. Publisher names are shown as attribution, and opening a story takes the reader to that publisher's article; these APIs provide headlines and summaries, not full article text.

1. Put the NewsAPI.org key in the **server-only** `NEWSAPI_API_KEY` entry and the NewsData.io key in `NEWSDATA_API_KEY` in your ignored local `.env` file. Never use `EXPO_PUBLIC_` names, put keys in app code, or commit them. Rotate any key shared publicly or committed by mistake.
2. Point `EXPO_PUBLIC_API_URL` at the backend reachable from the device (for example, `http://localhost:8787` for web on the same computer, or your computer's LAN address for a phone).
3. Restart the backend and fully reload/restart Expo. Health reports `newsApiConfigured` and `newsDataConfigured` separately. The feed displays headlines from whichever configured providers respond successfully; a temporary failure from one source does not prevent using the other.

The feed requests up to 10 headlines per configured provider per page and loads more as you approach the end. When all providers run out of results, it cycles through loaded headlines while checking for new ones, no more than once every two minutes. Multiple sources increase variety, but no provider can guarantee an endless supply of new articles. Each category/page is cached for two minutes. Follow [NewsAPI's pricing and plan terms](https://newsapi.org/pricing) and [NewsData.io's plans and usage](https://newsdata.io/pricing) before distributing the app or using it beyond development. For Docker Compose, Compose reads both keys from the host environment or root `.env`; for Kubernetes, add `NEWSAPI_API_KEY` and `NEWSDATA_API_KEY` to the existing `vini-api-secrets` Secret. Never put keys directly in a ConfigMap or manifest.

## Build for devices

Use Expo's current setup guide: https://docs.expo.dev/build/setup/

```sh
npx expo install expo-dev-client
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile preview --platform ios
```

Before signing, replace the placeholder `com.example.vini.news` identifiers with your own unique IDs. Configure your Expo project and Apple/Google signing accounts. iOS internal distribution requires registered devices and appropriate Apple credentials. Production builds and submissions require store accounts and review. Nothing has been submitted or published.

## Content and launch scope

All six stories are original **illustrative samples**, not current news. Resource links lead to background sites, not evidence of new events. Only Chicago has a local sample; selecting another city intentionally hides it. Photo: Chicago by Unsplash, asset URL recorded in `ASSETS.md`.

To launch, add licensed/authorized news ingestion, dated article-level citations, editorial review, deduplication and correction workflows, real city coverage, account/privacy/deletion flows if accounts are added, push notifications, and store assets. Do not scrape or republish Way2News content. The app has its own name, design, and demo copy.

## Checks

```sh
npm run typecheck
npm run export
mvn -f server-java/pom.xml test
docker compose config
```

Export generates JavaScript bundles/assets, not signed app binaries. See `VALIDATION.md` for checks performed in this workspace and device-testing limitations.

## Structure

- `App.tsx`: responsive native UI, playback, state, navigation, and AI client.
- `src/stories.json`: shared illustrative story collection.
- `src/model.ts`: category/city/search selection logic.
- `server/index.mjs`: optional server-side AI gateway.
- `server-java/`: Java Spring Boot API and Docker image.
- `docker-compose.yml`, `k8s/`: local container and Kubernetes deployment setup.
- `app.json`, `eas.json`: platform and build configuration.

## Updating from the original prototype

Stop Expo with Ctrl+C. Replace `App.tsx` and add `src/SwipePager.tsx` from this ZIP in your existing project. Keep your `.env` and existing dependencies. Run `npm run web` again. For the prebuilt preview, replace the `dist` folder too.
