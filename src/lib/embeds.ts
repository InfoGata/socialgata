export type YouTubeEmbed = {
  id: string;
  /** Seconds into the video, from a `t=` or `start=` on the link. */
  start?: number;
  /** Shorts are portrait, so the player needs a different box. */
  isShort: boolean;
};

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

// Path forms that carry the id as their second segment.
const ID_PATHS = new Set(["shorts", "embed", "live", "v"]);

/** The http(s) url in `url`, if it is one. */
function parseHttpUrl(url?: string): URL | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** Accepts `90`, `90s` and `1h2m3s`. */
function parseStart(value: string | null): number | undefined {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value) || undefined;
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (!match || !match[0]) return undefined;
  const [, h, m, s] = match;
  const seconds = Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
  return seconds || undefined;
}

/**
 * The YouTube video a link points at, if it is one. Worked out from the url
 * alone so every plugin that links to YouTube gets a player, without each one
 * having to report the embed itself.
 */
export function getYouTubeEmbed(url?: string): YouTubeEmbed | undefined {
  const parsed = parseHttpUrl(url);
  if (!parsed) return undefined;

  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);
  let id: string | undefined;
  let isShort = false;

  if (host === "youtu.be") {
    id = segments[0];
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (segments[0] === "watch") {
      id = parsed.searchParams.get("v") ?? undefined;
    } else if (segments[0] && ID_PATHS.has(segments[0])) {
      id = segments[1];
      isShort = segments[0] === "shorts";
    }
  }

  if (!id || !VIDEO_ID.test(id)) return undefined;
  const start = parseStart(parsed.searchParams.get("t") ?? parsed.searchParams.get("start"));
  return { id, isShort, ...(start ? { start } : {}) };
}

/**
 * The no-cookie host: nothing is set on the reader until they press play,
 * and a feed can hold dozens of these.
 */
export function youTubeEmbedSrc(embed: YouTubeEmbed, options: { autoplay?: boolean } = {}): string {
  const params = new URLSearchParams({ playsinline: "1" });
  if (embed.start) params.set("start", String(embed.start));
  if (options.autoplay) params.set("autoplay", "1");
  return `https://www.youtube-nocookie.com/embed/${embed.id}?${params}`;
}

/** For plugins that link a video without giving a preview image. */
export function youTubeThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export type StreamableEmbed = { id: string };

const STREAMABLE_HOSTS = new Set(["streamable.com", "www.streamable.com"]);

// Shortcodes are short and lowercase; older ones have as few as four characters.
const STREAMABLE_ID = /^[a-z0-9]{4,12}$/i;

// Player forms, which carry the shortcode as their second segment.
const STREAMABLE_ID_PATHS = new Set(["e", "o", "s"]);

// Site pages that would otherwise pass for a shortcode.
const STREAMABLE_PAGES = new Set([
  "about",
  "blog",
  "careers",
  "contact",
  "documentation",
  "enterprise",
  "login",
  "pricing",
  "privacy",
  "settings",
  "signup",
  "terms",
  "upload",
  "videos",
]);

/** The Streamable video a link points at, if it is one; see {@link getYouTubeEmbed}. */
export function getStreamableEmbed(url?: string): StreamableEmbed | undefined {
  const parsed = parseHttpUrl(url);
  if (!parsed) return undefined;
  if (!STREAMABLE_HOSTS.has(parsed.hostname.toLowerCase())) return undefined;

  const segments = parsed.pathname.split("/").filter(Boolean);
  const id = segments[0] && STREAMABLE_ID_PATHS.has(segments[0]) ? segments[1] : segments[0];
  if (!id || !STREAMABLE_ID.test(id) || STREAMABLE_PAGES.has(id.toLowerCase())) return undefined;
  return { id };
}

/** The player Streamable's own oEmbed hands out. */
export function streamableEmbedSrc(embed: StreamableEmbed, options: { autoplay?: boolean } = {}): string {
  const params = new URLSearchParams();
  if (options.autoplay) params.set("autoplay", "1");
  const query = params.size ? `?${params}` : "";
  return `https://streamable.com/o/${embed.id}${query}`;
}

/**
 * Streamable's poster for a video. Unlike YouTube's it isn't guaranteed: very
 * old videos and removed ones 403, so the image needs somewhere to fall back to.
 */
export function streamableThumbnail(id: string): string {
  return `https://cdn-cf-east.streamable.com/image/${id}.jpg`;
}

export type TwitchEmbed = {
  /** A live channel, a past broadcast or a clip; each has its own player url. */
  kind: "channel" | "video" | "clip";
  id: string;
  /** Seconds into a past broadcast, from a `t=` on the link. */
  start?: number;
};

const TWITCH_HOSTS = new Set(["twitch.tv", "www.twitch.tv", "m.twitch.tv"]);
const TWITCH_CHANNEL = /^[a-z0-9_]{3,25}$/i;
const TWITCH_CLIP = /^[A-Za-z0-9_-]{5,}$/;

// Site pages that would otherwise pass for a channel name.
const TWITCH_PAGES = new Set([
  "about",
  "directory",
  "downloads",
  "drops",
  "following",
  "friends",
  "inventory",
  "jobs",
  "login",
  "logout",
  "messages",
  "moderator",
  "payments",
  "popout",
  "prime",
  "search",
  "settings",
  "signup",
  "store",
  "subscriptions",
  "team",
  "turbo",
  "videos",
  "wallet",
]);

/** The Twitch stream, broadcast or clip a link points at; see {@link getYouTubeEmbed}. */
export function getTwitchEmbed(url?: string): TwitchEmbed | undefined {
  const parsed = parseHttpUrl(url);
  if (!parsed) return undefined;
  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);

  const clip = (id?: string): TwitchEmbed | undefined =>
    id && TWITCH_CLIP.test(id) ? { kind: "clip", id } : undefined;

  if (host === "clips.twitch.tv") {
    if (segments[0] === "embed") return clip(parsed.searchParams.get("clip") ?? undefined);
    // Some links carry the channel too: clips.twitch.tv/<channel>/clip/<slug>.
    return clip(segments[1] === "clip" ? segments[2] : segments[0]);
  }
  if (!TWITCH_HOSTS.has(host)) return undefined;

  if (segments[1] === "clip") return clip(segments[2]);

  // /videos/<id>, and /<channel>/video/<id> or the older /<channel>/v/<id>.
  const videoId =
    segments[0] === "videos"
      ? segments[1]
      : segments[1] === "video" || segments[1] === "v"
      ? segments[2]
      : undefined;
  if (videoId) {
    if (!/^\d+$/.test(videoId)) return undefined;
    const start = parseStart(parsed.searchParams.get("t"));
    return { kind: "video", id: videoId, ...(start ? { start } : {}) };
  }

  const channel = segments[0]?.toLowerCase();
  if (segments.length !== 1 || !TWITCH_CHANNEL.test(channel) || TWITCH_PAGES.has(channel)) {
    return undefined;
  }
  return { kind: "channel", id: channel };
}

/**
 * Twitch only lets its player be framed by the host named in `parent`, and
 * there is none to name when the packaged desktop app runs from file://.
 */
const canEmbedTwitch = () => !!window.location.hostname;

export function twitchEmbedSrc(embed: TwitchEmbed, options: { autoplay?: boolean } = {}): string {
  const params = new URLSearchParams({
    parent: window.location.hostname,
    // Sent either way: the player starts itself unless told not to.
    autoplay: String(!!options.autoplay),
  });
  if (embed.kind === "clip") {
    params.set("clip", embed.id);
    return `https://clips.twitch.tv/embed?${params}`;
  }
  if (embed.kind === "video") {
    params.set("video", `v${embed.id}`);
    if (embed.start) params.set("time", `${embed.start}s`);
  } else {
    params.set("channel", embed.id);
  }
  return `https://player.twitch.tv/?${params}`;
}

export type VimeoEmbed = {
  id: string;
  /** The key an unlisted video's link carries; it won't play without it. */
  hash?: string;
  /** Seconds into the video, from a `#t=` on the link. */
  start?: number;
};

const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

// The forms a video's link takes: /<id>, /video/<id>, /channels/<name>/<id>,
// /groups/<name>/videos/<id>, /album/<id>/video/<id> and /showcase/<id>/video/<id>.
// An unlisted video's has its hash after the id.
const VIMEO_PATH =
  /^\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/|(?:album|showcase)\/\d+\/video\/)?(\d+)(?:\/([0-9a-f]+))?\/?$/i;

/** The Vimeo video a link points at, if it is one; see {@link getYouTubeEmbed}. */
export function getVimeoEmbed(url?: string): VimeoEmbed | undefined {
  const parsed = parseHttpUrl(url);
  if (!parsed || !VIMEO_HOSTS.has(parsed.hostname.toLowerCase())) return undefined;
  const match = VIMEO_PATH.exec(parsed.pathname);
  if (!match) return undefined;

  const hash = match[2] ?? parsed.searchParams.get("h") ?? undefined;
  const start = parseStart(new URLSearchParams(parsed.hash.slice(1)).get("t"));
  return {
    id: match[1],
    ...(hash && /^[0-9a-f]+$/i.test(hash) ? { hash } : {}),
    ...(start ? { start } : {}),
  };
}

export function vimeoEmbedSrc(embed: VimeoEmbed, options: { autoplay?: boolean } = {}): string {
  // `dnt` keeps Vimeo from tracking the reader, as YouTube's no-cookie host does.
  const params = new URLSearchParams({ dnt: "1" });
  if (embed.hash) params.set("h", embed.hash);
  if (options.autoplay) params.set("autoplay", "1");
  const start = embed.start ? `#t=${embed.start}s` : "";
  return `https://player.vimeo.com/video/${embed.id}?${params}${start}`;
}

export type RedgifsEmbed = { id: string };

const REDGIFS_HOSTS = new Set(["redgifs.com", "www.redgifs.com", "v3.redgifs.com"]);

/** The Redgifs clip a link points at, if it is one; see {@link getYouTubeEmbed}. */
export function getRedgifsEmbed(url?: string): RedgifsEmbed | undefined {
  const parsed = parseHttpUrl(url);
  if (!parsed || !REDGIFS_HOSTS.has(parsed.hostname.toLowerCase())) return undefined;
  // The id can be followed by a title: /watch/<id>-some-words.
  const id = /^\/(?:watch|ifr)\/([a-z0-9]+)(?:-[^/]*)?\/?$/i.exec(parsed.pathname)?.[1];
  return id ? { id: id.toLowerCase() } : undefined;
}

/** Takes no options: the player always starts itself. */
export function redgifsEmbedSrc(embed: RedgifsEmbed): string {
  return `https://www.redgifs.com/ifr/${embed.id}`;
}

/** A video from another site that plays in an iframe of that site's player. */
export type VideoEmbed =
  | ({ provider: "youtube" } & YouTubeEmbed)
  | ({ provider: "streamable" } & StreamableEmbed)
  | ({ provider: "twitch" } & TwitchEmbed)
  | ({ provider: "vimeo" } & VimeoEmbed)
  | ({ provider: "redgifs" } & RedgifsEmbed);

export function getVideoEmbed(url?: string): VideoEmbed | undefined {
  const youTube = getYouTubeEmbed(url);
  if (youTube) return { provider: "youtube", ...youTube };
  const streamable = getStreamableEmbed(url);
  if (streamable) return { provider: "streamable", ...streamable };
  const twitch = canEmbedTwitch() ? getTwitchEmbed(url) : undefined;
  if (twitch) return { provider: "twitch", ...twitch };
  const vimeo = getVimeoEmbed(url);
  if (vimeo) return { provider: "vimeo", ...vimeo };
  const redgifs = getRedgifsEmbed(url);
  if (redgifs) return { provider: "redgifs", ...redgifs };
  return undefined;
}

export function videoEmbedSrc(embed: VideoEmbed, options: { autoplay?: boolean } = {}): string {
  switch (embed.provider) {
    case "youtube":
      return youTubeEmbedSrc(embed, options);
    case "streamable":
      return streamableEmbedSrc(embed, options);
    case "twitch":
      return twitchEmbedSrc(embed, options);
    case "vimeo":
      return vimeoEmbedSrc(embed, options);
    case "redgifs":
      return redgifsEmbedSrc(embed);
  }
}

/** Undefined for the sites whose preview can't be worked out from the link. */
export function videoEmbedThumbnail(embed: VideoEmbed): string | undefined {
  switch (embed.provider) {
    case "youtube":
      return youTubeThumbnail(embed.id);
    case "streamable":
      return streamableThumbnail(embed.id);
    default:
      return undefined;
  }
}
