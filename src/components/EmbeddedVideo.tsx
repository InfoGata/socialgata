import React from "react";
import VideoPlayer from "./VideoPlayer";

type Props = {
  /** Ordered best-first; each is tried in turn until one plays. */
  sources: string[];
  /** The page the video came from, offered when no source plays. */
  link: string;
  /** What the author called the video, when they gave it a name. */
  caption?: string;
  width?: number;
  height?: number;
};

const MAX_HEIGHT = 400;
/** Box for a video whose dimensions the plugin couldn't tell us. */
const UNKNOWN_SIZE = { width: 534, height: 300 };
/** How far off screen a player is mounted, so it is ready on arrival. */
const PRELOAD_MARGIN = "300px";

/**
 * Fits the video under the height cap at its own ratio. The box keeps this
 * size before, during and after loading, so nothing in the thread moves; a
 * video that turns out to be another shape is letterboxed inside it.
 */
const boxSize = (width?: number, height?: number) => {
  if (!width || !height) return UNKNOWN_SIZE;
  const scale = Math.min(1, MAX_HEIGHT / height);
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
};

/**
 * A video embedded in a post or comment body.
 *
 * A player starts buffering as soon as it mounts, and a thread can hold dozens
 * of videos, so it is only mounted once the box nears the viewport. It stays
 * mounted from then on: scrolling past shouldn't lose the reader's place.
 */
const EmbeddedVideo: React.FC<Props> = ({
  sources,
  link,
  caption,
  width,
  height,
}) => {
  const boxRef = React.useRef<HTMLSpanElement>(null);
  const [near, setNear] = React.useState(
    () => typeof IntersectionObserver === "undefined",
  );

  React.useEffect(() => {
    const box = boxRef.current;
    if (near || !box) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      { rootMargin: PRELOAD_MARGIN },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [near]);

  return (
    // Spans, not divs: this lands inside the <p> the plugin left in place.
    <span className="my-2 block max-w-full">
      <span
        ref={boxRef}
        data-testid="embedded-video"
        className="flex max-w-full items-center justify-center overflow-hidden rounded-md border bg-muted"
        style={boxSize(width, height)}
      >
        {near && (
          <VideoPlayer
            sources={sources.map((source) => ({ source }))}
            fallbackLink={link}
            className="h-full w-full bg-black object-contain"
          />
        )}
      </span>
      {caption && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          {caption}
        </a>
      )}
    </span>
  );
};

export default EmbeddedVideo;
