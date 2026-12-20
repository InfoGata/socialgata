# TODO

## Plugin ideas

Roughly in priority order within each section.

### Top picks
- [ ] **RSS / Atom / JSON Feed (generic)**: each feed URL is a community.
  Covers blogs, Substack, YouTube channel feeds, subreddit RSS, GitHub
  releases. Most feeds send no CORS headers, so it needs the extension or a
  proxy.
- [ ] **Discourse**: one JSON API on thousands of forums (`/latest.json`,
  `/t/{id}.json`, `/categories.json`). Any Discourse site is an instance,
  categories are communities, topics use `ForumPost`. CORS is off on most
  sites.
- [ ] **Stack Exchange**: public API with CORS. Sites are instances, tags are
  communities, questions are posts, answers are comments. Reads need no key.
- [ ] **Nostr**: relays are instances, `MicroblogPost`. WebSockets only
  (NIP-01), so no CORS issue. NIP-07 signing could handle login later.
- [ ] **YouTube via Invidious/Piped**: channels are communities, videos are
  posts, with comment threads. Uses the existing hls.js `VideoPlayer`. Public
  instances come and go, so it needs a way to switch when one dies.

### Fediverse gaps
- [ ] **Mbin/kbin and PieFed**: Reddit-like and multi-instance like Lemmy, but
  their APIs differ.
- [ ] **Misskey/Sharkey/Iceshrimp**: API isn't Mastodon's.
- [ ] **Pixelfed**: API is mostly Mastodon-compatible; test the Mastodon
  plugin against it before writing a new one.

### Other
- [ ] **Telegram public channels**: scrape `t.me/s/<channel>` (no login),
  microblog layout. Needs the extension.
- [ ] **dev.to / Forem**: public API; any Forem site is an instance.
- [ ] **Tildes**: no API, scrape the HTML.
- [ ] **Mailing-list archives (public-inbox, e.g. lore.kernel.org)**: deep
  threads that suit the comment view.
- [ ] **Tumblr**: decent API, but each user needs their own API key.

### Sync providers
- [ ] **WebDAV (Nextcloud, ownCloud, NAS)**: self-hosted.
- [ ] **OneDrive**
- [ ] **remoteStorage**
