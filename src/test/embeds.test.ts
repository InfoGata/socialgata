import { describe, expect, it, vi } from "vitest";
import {
  getRedgifsEmbed,
  getStreamableEmbed,
  getTwitchEmbed,
  getVideoEmbed,
  getVimeoEmbed,
  getYouTubeEmbed,
  redgifsEmbedSrc,
  streamableEmbedSrc,
  twitchEmbedSrc,
  vimeoEmbedSrc,
  youTubeEmbedSrc,
} from "@/lib/embeds";

const ID = "dQw4w9WgXcQ";

describe("getYouTubeEmbed", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?feature=share&v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&list=RDAMVM`,
    `http://www.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc123`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}`,
    `https://www.youtube.com/v/${ID}`,
  ])("finds the video in %s", (url) => {
    expect(getYouTubeEmbed(url)).toEqual({ id: ID, isShort: false });
  });

  it("marks a Short as portrait", () => {
    expect(getYouTubeEmbed(`https://www.youtube.com/shorts/${ID}`)).toEqual({
      id: ID,
      isShort: true,
    });
  });

  it.each([
    ["90", 90],
    ["90s", 90],
    ["1m30s", 90],
    ["1h2m3s", 3723],
    ["2m", 120],
  ])("reads t=%s as %i seconds", (t, seconds) => {
    expect(getYouTubeEmbed(`https://youtu.be/${ID}?t=${t}`)?.start).toBe(seconds);
  });

  it("reads start= as well as t=", () => {
    expect(getYouTubeEmbed(`https://www.youtube.com/embed/${ID}?start=42`)?.start).toBe(42);
  });

  it("ignores a start time it can't read", () => {
    expect(getYouTubeEmbed(`https://youtu.be/${ID}?t=soon`)).toEqual({ id: ID, isShort: false });
  });

  it.each([
    undefined,
    "",
    "not a url",
    `https://vimeo.com/watch?v=${ID}`,
    `https://notyoutube.com/watch?v=${ID}`,
    `https://youtube.com.evil.example/watch?v=${ID}`,
    "https://www.youtube.com/watch?v=short",
    `https://www.youtube.com/watch?v=${ID}x`,
    "https://www.youtube.com/channel/UCuAXFkgsw1L7xaCfnd5JJOw",
    "https://www.youtube.com/@somechannel",
    "https://www.youtube.com/playlist?list=PL123",
    `javascript:alert(1)//youtu.be/${ID}`,
  ])("rejects %s", (url) => {
    expect(getYouTubeEmbed(url)).toBeUndefined();
  });
});

describe("youTubeEmbedSrc", () => {
  it("uses the no-cookie host", () => {
    const src = new URL(youTubeEmbedSrc({ id: ID, isShort: false }));
    expect(src.origin).toBe("https://www.youtube-nocookie.com");
    expect(src.pathname).toBe(`/embed/${ID}`);
    expect(src.searchParams.get("autoplay")).toBeNull();
  });

  it("carries the start time and autoplay", () => {
    const src = new URL(youTubeEmbedSrc({ id: ID, isShort: false, start: 90 }, { autoplay: true }));
    expect(src.searchParams.get("start")).toBe("90");
    expect(src.searchParams.get("autoplay")).toBe("1");
  });
});

describe("getStreamableEmbed", () => {
  it.each([
    "https://streamable.com/3fq451",
    "https://www.streamable.com/3fq451",
    "http://streamable.com/3fq451",
    "https://streamable.com/3fq451?src=player-page-share",
    "https://streamable.com/e/3fq451",
    "https://streamable.com/o/3fq451",
    "https://streamable.com/s/3fq451/abcdef",
  ])("finds the video in %s", (url) => {
    expect(getStreamableEmbed(url)).toEqual({ id: "3fq451" });
  });

  it("accepts an old four-character shortcode", () => {
    expect(getStreamableEmbed("https://streamable.com/lqfz")).toEqual({ id: "lqfz" });
  });

  it.each([
    undefined,
    "https://streamable.com/",
    "https://streamable.com/login",
    "https://streamable.com/upload",
    "https://streamable.com/abc",
    "https://streamable.com/3fq4-51",
    "https://notstreamable.com/3fq451",
    "https://streamable.com.evil.example/3fq451",
    "javascript:alert(1)//streamable.com/3fq451",
  ])("rejects %s", (url) => {
    expect(getStreamableEmbed(url)).toBeUndefined();
  });
});

describe("streamableEmbedSrc", () => {
  it("uses the oEmbed player, with autoplay only when asked", () => {
    expect(streamableEmbedSrc({ id: "3fq451" })).toBe("https://streamable.com/o/3fq451");
    expect(streamableEmbedSrc({ id: "3fq451" }, { autoplay: true })).toBe(
      "https://streamable.com/o/3fq451?autoplay=1",
    );
  });
});

describe("getTwitchEmbed", () => {
  const SLUG = "ExcitedTubularMelonPraiseIt-2AA12gFagvu1g4qR";

  it.each([
    `https://clips.twitch.tv/${SLUG}`,
    `https://clips.twitch.tv/somechannel/clip/${SLUG}`,
    `https://clips.twitch.tv/embed?clip=${SLUG}`,
    `https://www.twitch.tv/somechannel/clip/${SLUG}?filter=clips`,
    `https://m.twitch.tv/somechannel/clip/${SLUG}`,
  ])("finds the clip in %s", (url) => {
    expect(getTwitchEmbed(url)).toEqual({ kind: "clip", id: SLUG });
  });

  it.each([
    "https://www.twitch.tv/videos/123456789",
    "https://www.twitch.tv/somechannel/video/123456789",
    "https://www.twitch.tv/somechannel/v/123456789",
  ])("finds the broadcast in %s", (url) => {
    expect(getTwitchEmbed(url)).toEqual({ kind: "video", id: "123456789" });
  });

  it("reads where a broadcast starts", () => {
    expect(getTwitchEmbed("https://www.twitch.tv/videos/123456789?t=1h2m3s")?.start).toBe(3723);
  });

  it("finds a live channel", () => {
    expect(getTwitchEmbed("https://www.twitch.tv/Some_Channel")).toEqual({
      kind: "channel",
      id: "some_channel",
    });
  });

  it.each([
    undefined,
    "https://www.twitch.tv/",
    "https://www.twitch.tv/directory",
    "https://www.twitch.tv/directory/category/chess",
    "https://www.twitch.tv/somechannel/about",
    "https://www.twitch.tv/somechannel/videos",
    "https://www.twitch.tv/videos/abc",
    "https://clips.twitch.tv/",
    "https://blog.twitch.tv/somepost",
    "https://nottwitch.tv/somechannel",
    "https://twitch.tv.evil.example/somechannel",
  ])("rejects %s", (url) => {
    expect(getTwitchEmbed(url)).toBeUndefined();
  });
});

describe("twitchEmbedSrc", () => {
  it("names this host as the parent, and says not to autoplay", () => {
    const src = new URL(twitchEmbedSrc({ kind: "channel", id: "somechannel" }));
    expect(src.origin).toBe("https://player.twitch.tv");
    expect(src.searchParams.get("channel")).toBe("somechannel");
    expect(src.searchParams.get("parent")).toBe(window.location.hostname);
    expect(src.searchParams.get("autoplay")).toBe("false");
  });

  it("prefixes a broadcast's id and carries its start time", () => {
    const src = new URL(twitchEmbedSrc({ kind: "video", id: "123", start: 90 }, { autoplay: true }));
    expect(src.searchParams.get("video")).toBe("v123");
    expect(src.searchParams.get("time")).toBe("90s");
    expect(src.searchParams.get("autoplay")).toBe("true");
  });

  it("plays a clip from the clips host", () => {
    const src = new URL(twitchEmbedSrc({ kind: "clip", id: "SomeSlug" }));
    expect(src.origin + src.pathname).toBe("https://clips.twitch.tv/embed");
    expect(src.searchParams.get("clip")).toBe("SomeSlug");
  });
});

describe("getVimeoEmbed", () => {
  it.each([
    "https://vimeo.com/76979871",
    "http://www.vimeo.com/76979871/",
    "https://vimeo.com/76979871?share=copy",
    "https://player.vimeo.com/video/76979871",
    "https://vimeo.com/channels/staffpicks/76979871",
    "https://vimeo.com/groups/shortfilms/videos/76979871",
    "https://vimeo.com/showcase/123/video/76979871",
  ])("finds the video in %s", (url) => {
    expect(getVimeoEmbed(url)).toEqual({ id: "76979871" });
  });

  it.each([
    "https://vimeo.com/76979871/abcdef1234",
    "https://player.vimeo.com/video/76979871?h=abcdef1234",
  ])("keeps the hash of an unlisted video in %s", (url) => {
    expect(getVimeoEmbed(url)).toEqual({ id: "76979871", hash: "abcdef1234" });
  });

  it("reads the start time", () => {
    expect(getVimeoEmbed("https://vimeo.com/76979871#t=1m30s")?.start).toBe(90);
  });

  it.each([
    undefined,
    "https://vimeo.com/",
    "https://vimeo.com/staff",
    "https://vimeo.com/staff/somefilm",
    "https://vimeo.com/showcase/123",
    "https://vimeo.com/ondemand/somefilm",
    "https://notvimeo.com/76979871",
    "https://vimeo.com.evil.example/76979871",
  ])("rejects %s", (url) => {
    expect(getVimeoEmbed(url)).toBeUndefined();
  });
});

describe("vimeoEmbedSrc", () => {
  it("asks not to track, and autoplays only when asked", () => {
    expect(vimeoEmbedSrc({ id: "1" })).toBe("https://player.vimeo.com/video/1?dnt=1");
    expect(vimeoEmbedSrc({ id: "1", hash: "ab12", start: 90 }, { autoplay: true })).toBe(
      "https://player.vimeo.com/video/1?dnt=1&h=ab12&autoplay=1#t=90s",
    );
  });
});

describe("getRedgifsEmbed", () => {
  it.each([
    "https://www.redgifs.com/watch/HappyExampleClip",
    "https://redgifs.com/watch/happyexampleclip",
    "https://v3.redgifs.com/watch/happyexampleclip#rel=user",
    "https://www.redgifs.com/watch/happyexampleclip-some-title",
    "https://www.redgifs.com/ifr/happyexampleclip",
  ])("finds the clip in %s", (url) => {
    expect(getRedgifsEmbed(url)).toEqual({ id: "happyexampleclip" });
  });

  it.each([
    undefined,
    "https://www.redgifs.com/",
    "https://www.redgifs.com/users/someone",
    "https://i.redgifs.com/i/happyexampleclip.jpg",
    "https://notredgifs.com/watch/happyexampleclip",
  ])("rejects %s", (url) => {
    expect(getRedgifsEmbed(url)).toBeUndefined();
  });

  it("plays from the embed page", () => {
    expect(redgifsEmbedSrc({ id: "happyexampleclip" })).toBe(
      "https://www.redgifs.com/ifr/happyexampleclip",
    );
  });
});

describe("getVideoEmbed", () => {
  it("tags each video with the site it plays on", () => {
    expect(getVideoEmbed(`https://youtu.be/${ID}`)).toEqual({ provider: "youtube", id: ID, isShort: false });
    expect(getVideoEmbed("https://streamable.com/3fq451")).toEqual({ provider: "streamable", id: "3fq451" });
    expect(getVideoEmbed("https://www.twitch.tv/somechannel")?.provider).toBe("twitch");
    expect(getVideoEmbed("https://vimeo.com/76979871")?.provider).toBe("vimeo");
    expect(getVideoEmbed("https://www.redgifs.com/watch/someclip")?.provider).toBe("redgifs");
    expect(getVideoEmbed("https://example.com/3fq451")).toBeUndefined();
  });

  it("leaves Twitch as a link where there is no host to name as its parent", () => {
    // The packaged desktop app runs from file://.
    vi.stubGlobal("location", { hostname: "" });
    try {
      expect(getVideoEmbed("https://www.twitch.tv/somechannel")).toBeUndefined();
      expect(getVideoEmbed("https://vimeo.com/76979871")?.provider).toBe("vimeo");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
