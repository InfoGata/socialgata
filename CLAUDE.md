# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Core Development
- `npm run dev` - Start Vite development server on port 3005
- `npm run build` - Build for production (TypeScript compile + Vite build)
- `npm run lint` - Run ESLint with TypeScript support
- `npm test` - Run Vitest test suite

Ports are unique per app in `~/projects/webapps` and `strictPort` is on, so a
collision fails instead of drifting: dev 3005, preview 4005, electron renderer 5005.
The dev port is part of every plugin's OAuth redirect uri: a plugin derives it
from the app's origin as `<origin>/login_popup.html`, so on 3005 that is
`http://localhost:3005/login_popup.html`. Changing the port means re-registering
that uri with each provider (Dropbox, Reddit) or their sign-in stops matching.

## Project Architecture

### Core Framework
React 19 + TypeScript application using:
- **TanStack Router** for file-based routing (`src/routes/`)
- **Redux Toolkit** for state management (`src/store/`)
- **Vite** as build tool with `@/` path alias for `src/`

### Plugin Architecture
The app aggregates social media content through a dynamic plugin system.

**Dynamic Plugin System** (runtime-loadable):
- Modeled after InfoGata's plugin architecture
- `src/contexts/PluginsContext.tsx` - Plugin management context (load, add, update, delete)
- `src/hooks/usePlugins.ts` - Hook to access plugin context
- `src/database.ts` - IndexedDB storage via Dexie for plugins and auth
- `src/services/plugin-service-adapter.ts` - Wraps dynamic plugins to implement ServiceType
- `src/plugin-utils.ts` - Utilities for loading plugins from URL/FileList, ID generation
- `src/default-plugins.ts` - List of available plugins users can install
- `public/pluginframe.html` - Sandboxed iframe entry point for plugin execution
- Uses `plugin-frame` library for secure iframe communication
- Plugins stored in IndexedDB with `PluginInfo` schema (id, name, script, manifest, options)
- Plugin authentication stored separately in `pluginAuths` table

**Plugin Loading Flow**:
1. PluginsProvider loads all plugins from IndexedDB on app startup
2. Each plugin script executes in sandboxed iframe (10s timeout)
3. PluginServiceAdapter wraps plugin to match ServiceType interface
4. Components use `usePlugins()` hook to access loaded plugins

**Dev Plugin Auto-Reload**:
- Plugins installed from `localhost` URLs are auto-polled every 3 seconds for changes
- To develop a plugin locally: serve its folder (`npx serve . -p 8080 --cors`), install via URL (`http://localhost:8080/manifest.json`), then run the plugin build in watch mode
- Changes are detected by comparing script content and auto-applied (logged to console as `[dev] Auto-updating plugin: ...`)

**Routes** support plugin-based URLs: `/plugins/$pluginId/feed`
- Platform-specific instances: `/plugins/$pluginId/instances/$instanceId/feed`

**Platform-specific post components**:
- `ForumPost.tsx` - For forum-style platforms (Reddit, Lemmy)
- `MicroblogPost.tsx` - For microblogging platforms (Twitter, Mastodon, Bluesky)
- `ImageboardPost.tsx` - For imageboards (4chan, etc.)
- `PostComponent.tsx` - Main component that routes to platform-specific components
- `PostWithComments.tsx` - Displays posts with their comment threads

### Key Technical Patterns
- **Theme System**: Custom CSS variables with Tailwind, managed by ThemeProvider
- **Internationalization**: i18next with type-safe translations

- **Component Library**: Radix UI + shadcn/ui components in `src/components/ui/`

### State Management
Redux store with slices:
- `authSlice.ts` - Authentication state
- `uiSlice.ts` - UI preferences (theme, cloud sync settings, etc.)

**Favorites System** (uses React Context instead of Redux):
- **automerge-repo** for offline-first CRDT-based favorites
- `src/sync/FavoritesRepoProvider.tsx` - Sets up automerge-repo with IndexedDB storage
- `src/sync/FavoritesContext.tsx` - React Context for favorites document + CloudSyncManager integration
- `src/sync/favorites-repo.ts` - CRDT operations (toggle, check, get favorites)
- `src/sync/useFavorites.ts` - Custom hooks for favorites state
- `src/components/FavoriteButton.tsx` - Star button component (supports instances, communities, posts, comments)
- `src/routes/favorites.tsx` - Favorites page with tabs
- `src/components/CommunityFeed.tsx` - Displays community header with favorite button
- Supported items: instances, communities, posts, comments
- Storage: IndexedDB via `@automerge/automerge-repo-storage-indexeddb`
- Local sync: Cross-tab via BroadcastChannel
- Cloud sync: Provided by plugins implementing `onSyncUpload`/`onSyncDownload`

**Cloud Sync Architecture**:
- **Primary storage**: IndexedDB (fast, offline-first); the cloud file is a copy
- **Shared genesis**: every device starts its document from the fixed bytes in
  `favorites-repo.ts` (`GENESIS_BASE64`), never `repo.create()`. Documents
  without a common first change can't be merged -- each has its own root maps.
  Never regenerate it. A local document from before it is copied onto a new
  genesis document once (`getOrCreateFavoritesHandle`).
- **Merge**: a sync downloads the cloud copy, merges it with
  `repo.import(bytes, { docId })` (a real automerge merge, so removals sync),
  and uploads only if the cloud copy was missing something.
- `src/sync/cloud/CloudSyncManager.ts` - `configure(config | null)` starts or
  stops syncing; it is idempotent and `FavoritesContext`'s effect cleanup always
  calls `configure(null)`. With auto sync on it syncs on startup, ~5s after a
  local change, on the interval, when the page is hidden or shown, and when
  back online; one tab at a time via a Web Lock. The same file is in AudioGata
  (`src/sync/cloud/`); keep them in step.
- Cloud file id `socialgata-favorites-v2`. The first sync to it copies in the
  old `socialgata-favorites` file (`importLegacyCloudFavorites`); older app
  versions keep writing that one, so they can't clobber v2.
- `src/sync/cloud/PluginSyncProviderAdapter.ts` - Wraps a sync-capable plugin to implement `CloudSyncProvider`
- `src/components/Settings/CloudSyncSettings.tsx` - Settings UI for connecting providers
- Settings stored in Redux `uiSlice.cloudSync`: pluginId, enabled, autoSync, syncIntervalSeconds
- No setup to document: install a sync-capable plugin and connect it from
  Settings. The provider's client id lives in that plugin, not in this app's
  environment.

### Bundle
`autoCodeSplitting` on the tanstackRouter plugin gives each route its own
chunk, so a visit parses the shell plus the route being shown rather than all
thirty. The plugin must be listed **before** `react()` in `vite.config.ts` --
it rewrites route files and has to see them before JSX is transformed. The
build fails with an explicit plugin-order error if that is swapped.

This moves code off the critical path; it does not reduce what is eventually
downloaded, since the service worker precaches every chunk either way. hls.js
is separately lazy (a dynamic import in `VideoPlayer`). The automerge wasm
(~2.7MB) is still loaded at boot because the favorites repo is created above
the router.

### Service Worker / PWA
`vite-plugin-pwa` (same library as the other InfoGata apps) in `vite.config.ts`,
web build only — the electron and capacitor builds are not wired to it.
`registerType: "autoUpdate"` so a client on a stale precached shell recovers
without needing the page to post SKIP_WAITING. `injectRegister: false`:
`src/lib/service-worker.ts` registers it on the web only and unregisters it
(plus its caches) in the native app, where it would keep serving the old
bundle after an OTA update.

The `navigateFallbackDenylist` is load-bearing: `public/` holds real pages
(`pluginframe.html`, `ui.html`, `login_popup.html`) and without the denylist the
SPA fallback hands them the app shell, which breaks every plugin. Any new file
added to `public/` is covered by the existing `/\.html$/` rule; anything
extensionless would need its own entry.

`maximumFileSizeToCacheInBytes` must stay above the automerge wasm (~2.7MB) or
the app installs and then won't open offline, and it fails silently.

### OTA Updates (native app)
`@capawesome/capacitor-live-update`, self-hosted: no `appId` and
`autoUpdateStrategy: "none"`, so nothing goes to Capawesome Cloud. `npm run
ota:publish` (`scripts/ota-publish.ts`) builds, zips `dist`, and attaches the
zip plus `ota.json` to GitHub release `v<version>`. `src/lib/ota-update.ts`
reads `releases/latest/download/ota.json`.
- **Opt-in** (`otaUpdates` in the persisted store, off by default): F-Droid
  requires it for updates that bypass its checks. While it is off the app never
  contacts GitHub for an update, and goes back to the binary's own bundle at
  the next start. So an OTA is not a way to reach every user; a fix for
  everyone needs a new binary.
- The Android build has to stay free of Google Play Services, Play Core and the
  google-services Gradle plugin, which F-Droid rejects. Check the dependencies
  of any native plugin before adding or upgrading it. (Capgo's updater was
  replaced for this reason.)
- A bundle is only installed on a binary with the same **native fingerprint**
  (`native-fingerprint.ts`): a hash of the Java/Swift, the gradle files,
  `capacitor.config.ts`, `ota-public-key.pem` and installed native plugin
  versions. The binary gets it through LiveUpdate's `defaultChannel`
  (`native-<hash>`, read with `getChannel()`), the bundle through
  `__NATIVE_FINGERPRINT__`. Changing any hashed file means the next release
  needs a new binary. Don't add `cap sync`-generated files to the hash: sync
  writes them after it reads the config, so the binary would get a stale
  fingerprint. `capacitor.config.ts` is transpiled to CommonJS by the Capacitor
  CLI, so no `import.meta` in it or anything it imports; paths come from
  `process.cwd()`.
- `ready()` runs from `components/OtaUpdates.tsx` (inside `PersistGate` in
  `app.tsx`) after the first commit, whatever the setting says. A downloaded
  bundle that doesn't reach it within 10s is rolled back to the binary's own
  bundle and blocked (`autoBlockRolledBackBundles`), so it is never downloaded
  again. A downloaded bundle starts at the next app start; Capacitor itself
  goes back to the binary's bundle when the app's version changes.
- One OTA per version: the app only installs versions newer than the one it is
  running.
- **Signed**: `capacitor.config.ts` embeds `ota-public-key.pem` as the plugin's
  `publicKey`, and the plugin refuses any zip without a SHA256withRSA signature
  by the private key (`scripts/ota-crypto.ts`). The file has to be SPKI (`BEGIN
  PUBLIC KEY`), the only form the plugin parses. The private key is outside the
  repo (`scripts/ota-paths.ts`, `OTA_PRIVATE_KEY_PATH`). The signature doesn't
  cover the version label in `ota.json`, so a bundle's id is
  `<version>-<fingerprint>` and a running bundle whose id doesn't match its own
  `__APP_VERSION__` and the binary's fingerprint rejects itself and resets.

### Versioning
`package.json` is the single source of truth; see the Versioning section of the
README. `build-info.ts` injects `__APP_VERSION__` and `__APP_COMMIT__` into both
vite configs, `src/lib/app-version.ts` is what the app reads, and
`android/app/build.gradle` derives `versionCode`/`versionName` from the same
file. Never hardcode a version anywhere else.

### Testing
Vitest with jsdom environment, testing utilities in `src/test/`

Plugins take a different path depending on whether the InfoGata extension is
present: with it they fetch directly, without it they go through whatever proxy
the plugin falls back to. Load any page with `?noextension` to take the second
path in a browser that has the extension installed -- `hasExtension` comes from
`@infogata/extension-components` and reports the extension as absent for that
tab until `?noextension=0`. Removing the origin from the extension's own list is
the only other way, and it affects every app.