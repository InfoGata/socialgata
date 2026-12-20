import { describe, expect, it } from "vitest";
import { fireEvent, within } from "@testing-library/react";
import { renderWithProviders } from "./renderWithProviders";
import MicroblogPost from "@/components/MicroblogPost";
import CommentComponent from "@/components/CommentComponent";
import { FavoritesContext } from "@/sync/FavoritesContext";
import type { FavoritesContextValue } from "@/sync/useFavoritesContext";
import type { Post } from "@/plugintypes";

const doc = { instances: {}, posts: {}, comments: {}, communities: {}, users: {} };
const favorites = {
  handle: { change: () => {}, doc: () => doc },
  doc,
  isReady: true,
} as unknown as FavoritesContextValue;

const base: Post = {
  apiId: "p1",
  pluginId: "a7f3e9b2c1d4",
  authorName: "someone",
  authorApiId: "someone",
  body: "hello",
};

const render = (ui: React.ReactElement) => {
  const { container } = renderWithProviders(
    <FavoritesContext.Provider value={favorites}>{ui}</FavoritesContext.Provider>,
  );
  return { container, ...within(container) };
};

// Bluesky's CDN urls have no file extension.
const image = { url: "https://cdn.test/thumb/a", fullUrl: "https://cdn.test/full/a" };
const withImage: Post = {
  ...base,
  images: [image],
  thumbnailUrl: image.url,
  url: image.fullUrl,
};

describe("microblog media", () => {
  it("does not render a linked page as an image on the post page", async () => {
    const { container, findByAltText } = render(
      <MicroblogPost
        post={{ ...base, url: "https://news.test/story", thumbnailUrl: "https://cdn.test/t" }}
        showFullPost
      />,
    );
    const thumb = await findByAltText("thumbnail url");
    expect(thumb.closest("a")?.getAttribute("href")).toBe("https://news.test/story");
    expect(container.querySelector('img[src="https://news.test/story"]')).toBeNull();
  });

  it("expands a single extensionless image in place", async () => {
    const { container, findByAltText } = render(<MicroblogPost post={withImage} />);
    fireEvent.click((await findByAltText("thumbnail")).closest("button")!);
    expect(container.querySelector('[aria-label="Collapse media"]')).not.toBeNull();
  });

  it("shows media attached to a reply", async () => {
    const { findByAltText } = render(
      <CommentComponent comment={withImage} platformType="microblog" />,
    );
    expect((await findByAltText("thumbnail")).getAttribute("src")).toBe(image.url);
  });

  it("plays a quoted post's video in place", async () => {
    const { container, findByAltText } = render(
      <MicroblogPost
        post={{
          ...base,
          quotedPost: {
            ...base,
            apiId: "q1",
            isVideo: true,
            url: "https://v.test/a.m3u8",
            videoSources: [{ source: "https://v.test/a.mp4" }],
            thumbnailUrl: "https://v.test/a.jpg",
          },
        }}
      />,
    );
    fireEvent.click((await findByAltText("video thumbnail")).closest("button")!);
    expect(container.querySelector("video")).not.toBeNull();
  });
});
