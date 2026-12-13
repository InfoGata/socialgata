import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, within } from "@testing-library/react";
import { renderWithProviders } from "./renderWithProviders";
import CommentComponent from "@/components/CommentComponent";
import ForumPost from "@/components/ForumPost";
import PostBody from "@/components/PostBody";
import { FavoritesContext } from "@/sync/FavoritesContext";
import type { FavoritesContextValue } from "@/sync/useFavoritesContext";
import type { FavoritesDoc } from "@/sync/favorites-repo";
import type { Post } from "@/plugintypes";

const PLUGIN_ID = "a7f3e9b2c1d4";

const PREVIEW =
  "https://preview.redd.it/fz9n29scvzih1.jpeg?width=960&format=pjpg&auto=webp&s=abc123";
const FULL =
  "https://preview.redd.it/fz9n29scvzih1.jpeg?width=1170&format=pjpg&auto=webp&s=full789";
const GIPHY_WEBP = "https://i.giphy.com/media/3o7aTrs458Hl05XONy/giphy.webp";
const GIPHY_GIF = "https://i.giphy.com/media/3o7aTrs458Hl05XONy/giphy.gif";
const GIPHY_PAGE = "https://giphy.com/gifs/3o7aTrs458Hl05XONy";

/** What the reddit plugin now emits for an uploaded comment image. */
const redditImageBody =
  `<div class="md"><p>lol <img src="${PREVIEW}" alt="image" data-sg-media="image" ` +
  `data-sg-full="${FULL}" width="960" height="1200"></p></div>`;

const giphyBody =
  `<div class="md"><p><img src="${GIPHY_WEBP}" alt="gif" data-sg-media="gif" ` +
  `data-sg-fallback="${GIPHY_GIF}" data-sg-link="${GIPHY_PAGE}"></p></div>`;

const emptyDoc: FavoritesDoc = {
  instances: {},
  posts: {},
  comments: {},
  communities: {},
  users: {},
};

// Only the pieces of the automerge handle the favorite hooks touch.
const favoritesValue = {
  handle: { change: () => {}, doc: () => emptyDoc },
  doc: emptyDoc,
  isReady: true,
} as unknown as FavoritesContextValue;

/**
 * Queries are scoped to each render's own container rather than `screen`.
 * Renders in this suite are left mounted (as in post-body.test.tsx) because
 * unmounting mid-test tears down PluginsProvider while its load is still in
 * flight; scoping keeps them from matching each other.
 */
const renderBody = (body: string) => {
  const { container } = renderWithProviders(
    <PostBody body={body} pluginId={PLUGIN_ID} />,
  );
  return within(container);
};

const renderComment = (body: string) => {
  const comment: Post = {
    apiId: "c1",
    authorName: "someone",
    authorApiId: "someone",
    pluginId: PLUGIN_ID,
    body,
  };
  const { container } = renderWithProviders(
    <FavoritesContext.Provider value={favoritesValue}>
      <CommentComponent comment={comment} routePluginId={PLUGIN_ID} />
    </FavoritesContext.Provider>,
  );
  return within(container);
};

type Scope = ReturnType<typeof within>;

// RouterProvider mounts asynchronously, so the first query must be awaited.
const image = (scope: Scope) =>
  scope.findByRole("img") as Promise<HTMLImageElement>;

describe("embedded media in bodies", () => {
  it("renders an embedded image lazily and height-capped", async () => {
    const img = await image(renderBody(redditImageBody));
    expect(img.getAttribute("src")).toBe(PREVIEW);
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.className).toContain("max-h-[400px]");
    // Reserves the box so the thread doesn't jump as images load.
    expect(img.getAttribute("width")).toBe("960");
  });

  it("holds the space open until the image loads", async () => {
    const scope = renderBody(redditImageBody);
    const img = await image(scope);
    // Capped height forces width:auto, which leaves an unloaded <img> with no
    // size at all — without this the comment renders as an empty row.
    const wrapper = img.closest("span") as HTMLElement;
    expect(wrapper.style.minHeight).toBe("400px");

    fireEvent.load(img);
    expect(wrapper.style.minHeight).toBe("");
  });

  it("holds space open for an image with no known dimensions", async () => {
    // Giphy embeds arrive with no dimensions at all.
    const scope = renderBody(giphyBody);
    const wrapper = (await image(scope)).closest("span") as HTMLElement;
    expect(wrapper.style.minHeight).toBe("200px");
  });

  it("keeps the surrounding prose in place", async () => {
    const img = await image(renderBody(redditImageBody));
    expect(img.closest("p")?.textContent).toContain("lol");
  });

  it("swaps in the full resolution on click and back again", async () => {
    const scope = renderBody(redditImageBody);
    await image(scope);

    fireEvent.click(scope.getByRole("button", { name: "Expand image" }));
    expect((await image(scope)).getAttribute("src")).toBe(FULL);
    expect((await image(scope)).className).not.toContain("max-h-[400px]");

    fireEvent.click(scope.getByRole("button", { name: "Collapse image" }));
    expect((await image(scope)).getAttribute("src")).toBe(PREVIEW);
    expect((await image(scope)).className).toContain("max-h-[400px]");
  });

  it("falls back webp to gif to the plain link", async () => {
    const scope = renderBody(giphyBody);
    expect((await image(scope)).getAttribute("src")).toBe(GIPHY_WEBP);

    // A giphy url derived from an id can 404; the gif is the second chance.
    fireEvent.error(await image(scope));
    expect((await image(scope)).getAttribute("src")).toBe(GIPHY_GIF);

    fireEvent.error(await image(scope));
    expect(scope.queryByRole("img")).toBeNull();
    const link = (await scope.findByText(GIPHY_PAGE, {
      selector: "a",
    })) as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe(GIPHY_PAGE);
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("collapses rather than breaking when only the full size fails", async () => {
    const scope = renderBody(redditImageBody);
    await image(scope);
    fireEvent.click(scope.getByRole("button", { name: "Expand image" }));
    fireEvent.error(await image(scope));
    expect((await image(scope)).getAttribute("src")).toBe(PREVIEW);
  });

  it("refuses a data: source, which DOMPurify allows through", async () => {
    const scope = renderBody(
      '<p>subject<img src="data:image/svg+xml,<svg/>" data-sg-media="image"></p>',
    );
    await scope.findByText("subject");
    expect(scope.queryByRole("button", { name: /image/ })).toBeNull();
  });

  it("leaves custom emoji as inline glyphs", async () => {
    const scope = renderBody(
      '<p>subject <img class="emoji" src="https://mastodon.social/e/blob.png" alt=":blob:"></p>',
    );
    await scope.findByText(/subject/);
    // No expand button means it fell through to plain rendering.
    expect(scope.queryByRole("button", { name: "Expand image" })).toBeNull();
  });
});

describe("CommentComponent bodies", () => {
  it("embeds an image in a forum comment", async () => {
    expect((await image(renderComment(redditImageBody))).getAttribute("src")).toBe(
      PREVIEW,
    );
  });

  it("hardens external anchors in comments", async () => {
    // Reddit's own giphy anchors arrive with target=_blank and no rel.
    const scope = renderComment(
      '<div class="md"><p><a href="https://giphy.com/gifs/x" target="_blank">giphy</a></p></div>',
    );
    const link = (await scope.findByText("giphy", {
      selector: "a",
    })) as HTMLAnchorElement;
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("routes an internal plugin link in a comment through the router", async () => {
    const scope = renderComment(
      `<p><a href="/plugins/${PLUGIN_ID}/user/nasa">u/nasa</a></p>`,
    );
    const link = (await scope.findByText("u/nasa", {
      selector: "a",
    })) as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe(`/plugins/${PLUGIN_ID}/user/nasa`);
  });
});

describe("embedded videos in bodies", () => {
  const PLAYER_PAGE =
    "https://reddit.com/link/19u1txkqihnhg/video/ljd2bxhs5a7i1/player";
  const HLS = "https://v.redd.it/ljd2bxhs5a7i1/HLSPlaylist.m3u8";
  // Plain files, so the player sets `src` without needing hls.js in jsdom.
  const MP4 = "https://example.com/clip.mp4";
  const BACKUP = "https://example.com/backup.mp4";

  const videoBody = ({ src = MP4, attrs = "", label = PLAYER_PAGE } = {}) =>
    `<div class="md"><p>Found on twitter <a href="${PLAYER_PAGE}" ` +
    `data-sg-media="video" data-sg-src="${src}" ${attrs}>${label}</a></p></div>`;

  /** Captures the observers so a test can decide when the box is in view. */
  const stubObserver = () => {
    const callbacks: IntersectionObserverCallback[] = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          callbacks.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    return () =>
      act(() => {
        callbacks.forEach((callback) =>
          callback(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            {} as IntersectionObserver,
          ),
        );
      });
  };

  beforeEach(() => {
    // jsdom has no media stack; the player calls this as it tears down.
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  });

  afterEach(() => {
    // Unmount first: the teardown is what needs the stub.
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const box = (scope: Scope) => scope.findByTestId("embedded-video");
  const player = (el: HTMLElement) => el.querySelector("video");

  it("mounts the player only once the box nears the viewport", async () => {
    const scrollIntoView = stubObserver();
    const el = await box(renderComment(videoBody()));
    expect(player(el)).toBeNull();

    scrollIntoView();
    expect(player(el)?.getAttribute("src")).toBe(MP4);
    expect(player(el)?.hasAttribute("controls")).toBe(true);
    expect(player(el)?.autoplay).toBe(false);
  });

  it("keeps the prose and drops the bare url the player stands in for", async () => {
    const scope = renderComment(videoBody({ src: HLS }));
    const el = await box(scope);
    expect(el.closest("p")?.textContent).toContain("Found on twitter");
    expect(scope.queryByText(PLAYER_PAGE)).toBeNull();
  });

  it("keeps a label the author wrote, as a link under the player", async () => {
    const scope = renderComment(videoBody({ label: "my <em>best</em> run" }));
    await box(scope);
    const caption = scope.getByText("my best run", { selector: "a" });
    expect(caption.getAttribute("href")).toBe(PLAYER_PAGE);
  });

  it("sizes the box from the video's dimensions, under the height cap", async () => {
    const sized = await box(
      renderComment(
        videoBody({ attrs: 'data-sg-width="1080" data-sg-height="1920"' }),
      ),
    );
    expect(sized.style.height).toBe("400px");
    expect(sized.style.width).toBe("225px");
  });

  it("holds a fixed box when the dimensions are unknown", async () => {
    const el = await box(renderComment(videoBody()));
    expect(el.style.height).toBe("300px");
  });

  it("tries the fallback, then links to the page rather than the file", async () => {
    const scrollIntoView = stubObserver();
    const el = await box(
      renderComment(videoBody({ attrs: `data-sg-fallback="${BACKUP}"` })),
    );
    scrollIntoView();

    fireEvent.error(player(el)!);
    expect(player(el)?.getAttribute("src")).toBe(BACKUP);

    fireEvent.error(player(el)!);
    expect(player(el)).toBeNull();
    expect(el.querySelector("a")?.getAttribute("href")).toBe(PLAYER_PAGE);
  });

  it("leaves a marked anchor as a link when its source isn't http", async () => {
    const scope = renderComment(videoBody({ src: "data:video/mp4,x" }));
    await scope.findByText(PLAYER_PAGE, { selector: "a" });
    expect(scope.queryByTestId("embedded-video")).toBeNull();
  });

  const renderPost = (body: string, showFullPost: boolean) => {
    const post: Post = {
      apiId: "p1",
      title: "A post",
      pluginId: PLUGIN_ID,
      body,
    };
    const { container } = renderWithProviders(
      <FavoritesContext.Provider value={favoritesValue}>
        <ForumPost post={post} showFullPost={showFullPost} />
      </FavoritesContext.Provider>,
    );
    return within(container);
  };

  it("embeds video and expandable images in a full forum post", async () => {
    await box(renderPost(videoBody(), true));
    const scope = renderPost(redditImageBody, true);
    await scope.findByRole("button", { name: "Expand image" });
  });

  it("keeps the feed teaser to text", async () => {
    const scope = renderPost(videoBody(), false);
    await scope.findByText(PLAYER_PAGE);
    expect(scope.queryByTestId("embedded-video")).toBeNull();
  });
});
