# FrameLog

FrameLog is a full-stack movie, TV episode, and upcoming release tracker built with React, TypeScript, Tailwind CSS, and Express. It pulls live poster artwork, cast/network metadata, and full season-by-season episode guides from public catalogs with zero API keys required.

## App Overview & Views

- **Overview Dashboard**: Displays summary counts for movies watched, episodes checked off, active TV series, and upcoming watchlist items, alongside a **Continue Watching** queue (with 1-click next-episode check-offs), recent movies, nearest upcoming releases, and an in-app release alert banner when watchlisted titles release.
- **Movies**: Search and log films, filter by `All`, `Watched`, or `Unwatched`, sort by recent additions, title, or release year, toggle watched status in one click, and assign 1–5 star ratings.
- **TV Shows & Episode Tracker**: Add any TV series to load its complete season and episode checklist. Open a show's episode drawer to switch between seasons, check off individual episodes or entire seasons, add custom episodes, or sync newly aired episodes from TVMaze. Checked-off episodes record watch timestamps for monthly tracking.
- **Upcoming Watchlist, Release Alerts & Discover**: Track upcoming movies and TV premieres with editable release dates and live countdowns (`In X days`, `Releases today`, `Out now`), browse live upcoming releases in the **Discover Upcoming Releases** feed, and move released items straight into your Movies or TV Shows library. Items released on or before today trigger an in-app alert banner, a count indicator on the **Watchlist** tab, a **Released** filter, and card highlights—controlled by a persistent **Release Alerts: On / Off** switch.
- **Statistics**: Interactive **Recharts** analytics view summarizing watched movies and TV episodes **By Genre** or **By Month**, with **All / Movies / Episodes** filtering, estimated watch time, top genre, average movie rating, a stacked bar chart, a distribution donut chart, and a breakdown table.
- **Add Title Modal (Live Search + Custom Entry)**: Search across TVMaze and IMDb public catalogs simultaneously or enter custom movies, series, and upcoming releases manually.
- **Local Persistence & Backups**: Library state and alert preferences are saved automatically in your browser's `localStorage`, with JSON **Export Backup** and **Import Backup** controls in the footer.

## Public Data Sources & Image Proxy

- **TVMaze API (`api.tvmaze.com`)**: Powers TV show search, network/status metadata, season/episode lists, episode airdate/runtime details, and upcoming streaming TV schedules.
- **IMDb Public Suggestion Feed (`v3.sg.media-imdb.com`)**: Powers feature film search, cast metadata, and upcoming film artwork.
- **Poster Proxy (`/api/poster`)**: Streams artwork through the Express server from an explicit HTTPS host allowlist (`static.tvmaze.com`, `m.media-amazon.com`, `ia.media-imdb.com`) so images render reliably without third-party referrer or CORS issues, with styled SVG fallbacks if an image is unavailable. On native Android via Capacitor, requests run directly on-device via `CapacitorHttp`.

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide icons, Vite
- **Backend**: Express (`server.ts`), Node.js, `tsx` (dev middleware)
- **Mobile**: Capacitor (`@capacitor/core`, `@capacitor/android`, `CapacitorHttp`)

## Project Structure

- `server.ts` — Express server providing `/api/*` endpoints, poster proxy, and Vite dev middleware (or static `dist/` serving in production)
- `capacitor.config.ts` — Capacitor configuration for the Android wrapper (`com.framelog.app`)
- `android/` — Generated Android Studio project synced with `dist/`
- `src/App.tsx` — Root application state, `localStorage` persistence, alert preferences, and JSON backup import/export
- `src/types.ts` — Shared TypeScript interfaces for movies, TV shows, episodes, watchlist items, and search results
- `src/utils/mediaApi.ts` — Unified API client using Express `/api/*` on web and standalone `CapacitorHttp` on native Android
- `src/utils/storage.ts` — `localStorage` helpers, alert preference persistence, episode progress calculations, and release countdown formatting
- `src/components/TopBar.tsx` — Top navigation bar, Watchlist release count indicator, and `+ Add Title` trigger
- `src/components/OverviewView.tsx` — Summary metrics, release alert banner, Continue Watching queue, recent movies, and upcoming highlights
- `src/components/MoviesView.tsx` — Filterable movie library with star ratings and watched toggles
- `src/components/TvShowsView.tsx` — Series progress cards with next-episode quick check-offs
- `src/components/ShowDetailDrawer.tsx` — Season tabs and episode-by-episode checklist drawer
- `src/components/WatchlistView.tsx` — Upcoming release countdowns, release alert toggle and highlights, and live Discover feed
- `src/components/StatisticsView.tsx` — Recharts bar/donut charts and tabular breakdown by genre or month
- `src/components/SearchAddModal.tsx` — Live public catalog search and manual title entry modal
- `src/components/PosterImage.tsx` — Resilient poster component with fallback artwork

## API Endpoints

- `GET /api/health` — Server health check
- `GET /api/search?q=<query>&type=all|movie|tv` — Combined search across IMDb movies and TVMaze series
- `GET /api/tv/:tvmazeId` — Fetches full show metadata and episode list for a TVMaze show ID
- `GET /api/discover/upcoming` — Fetches upcoming films and upcoming TVMaze streaming airings
- `GET /api/starter` — Seeds an initial starter library from live public APIs on first visit
- `GET /api/poster?url=<encoded_https_url>` — Allowlisted HTTPS image proxy

## Running Locally

FrameLog uses a Node/Express backend (`server.ts`) to query public media catalogs, proxy poster images, and serve the React/Vite frontend.

```bash
# Install dependencies
npm install

# Start development server on http://localhost:3000
npm run dev
```

## Building for Production

```bash
# 1. Build the React frontend into dist/
npm run build

# 2. Start the production server (serves /api/* and dist/ on port 3000)
NODE_ENV=production npm start
```

> **Note:** Because FrameLog relies on `server.ts` for `/api/search`, `/api/tv/:tvmazeId`, `/api/discover/upcoming`, and `/api/poster`, deploy it to a Node-capable host (such as Cloud Run, Render, Railway, or Fly.io) rather than static-only hosting.

## Putting FrameLog on Your Phone

### Option 1: Install from Your Browser (Easiest)

1. **Publish or deploy the app** to a public HTTPS URL (for example, using **Share / Deploy** in AI Studio or deploying to a Node host like Cloud Run, Render, or Railway).
2. **Open the URL on your phone**:
   - **iPhone (Safari)**: Open the URL, tap the **Share** icon, and select **Add to Home Screen**.
   - **Android (Chrome)**: Open the URL, tap the **⋮** menu, and select **Add to home screen** (or **Install app**).

### Option 2: Native Android App (Capacitor — Standalone APK)

FrameLog is pre-configured with **Capacitor** (`capacitor.config.ts`) and a standalone on-device API layer (`src/utils/mediaApi.ts`) using `CapacitorHttp`. When running inside the Android app, it calls TVMaze and IMDb directly from your phone—no external backend server is required.

1. **Export/download or clone the project** to a computer with [Android Studio](https://developer.android.com/studio) and **Node.js 22+** installed.
2. **Install dependencies and sync the Android project**:
   ```bash
   npm install
   npm run android:sync
   ```
   *(If the `android/` directory is not present yet, run `npx cap add android` once before `npm run android:sync`.)*
3. **Open in Android Studio and build/install**:
   ```bash
   npm run android:open
   ```
   - Connect your Android phone via USB (with **USB Debugging** enabled in Developer Options) and click **Run ▶** in Android Studio, **or**
   - Choose **Build → Build Bundle(s) / APK(s) → Build APK(s)** to generate a sideloadable `.apk` file (or **Generate Signed App Bundle / APK** for Play Store distribution).

> **Important after `git pull`:** Capacitor's generated web bundle (`android/app/src/main/assets/public/`) is excluded by `android/.gitignore`. Whenever you pull updates from GitHub, always run `npm install && npm run android:sync` (using Node 22+), then run **Build → Clean Project** in Android Studio before rebuilding so the app does not launch to a blank screen.

## Scripts

- `npm run dev` — Starts Express + Vite dev middleware on port `3000` (`tsx server.ts`)
- `npm run build` — Compiles the frontend into `dist/` (`vite build`)
- `npm start` — Runs the server (`node server.ts`; set `NODE_ENV=production` to serve `dist/`)
- `npm run lint` — Type-checks the project (`tsc --noEmit`)
- `npm run android:sync` — Builds `dist/` and syncs assets/plugins into `android/`
- `npm run android:open` — Opens the `android/` project in Android Studio
