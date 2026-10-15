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
- iOS/Android configuration and EAS build profiles.

## Java backend

The Java API implements the same `/health` and `/ask` endpoints as the original Node.js API. Both use the shared `src/stories.json`; choose either backend by pointing `EXPO_PUBLIC_API_URL` to its address. Java 21 and Maven are required.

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
