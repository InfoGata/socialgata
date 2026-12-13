import React from "react";
import { VideoEmbed as Embed, videoEmbedSrc } from "@/lib/embeds";

/** The player's box. Redgifs clips come in any shape and it letterboxes them. */
const sizeClass = (embed: Embed) => {
  if (embed.provider === "youtube" && embed.isShort) return "aspect-9/16 h-[70vh] max-w-full";
  if (embed.provider === "redgifs") return "h-[70vh] w-full max-w-3xl";
  return "aspect-video w-full max-w-3xl";
};

type Props = {
  embed: Embed;
  title: string;
  autoPlay?: boolean;
};

const VideoEmbed: React.FC<Props> = ({ embed, title, autoPlay }) => (
  <iframe
    src={videoEmbedSrc(embed, { autoplay: autoPlay })}
    title={title}
    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
    allowFullScreen
    loading="lazy"
    // index.html sends no Referer anywhere (4chan 403s on one), and YouTube
    // refuses to play without one — error 153. This overrides that for the
    // player alone.
    referrerPolicy="strict-origin-when-cross-origin"
    className={`mx-auto mb-2 block rounded-lg border-0 ${sizeClass(embed)}`}
  />
);

export default VideoEmbed;
