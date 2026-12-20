import { MessageSquareIcon, ExternalLinkIcon, PlayIcon, ImagesIcon } from "lucide-react";
import { useState } from "react";
import { getVideoEmbed, videoEmbedThumbnail } from "@/lib/embeds";

type ImageThumbnailProps = {
  url?: string;
  thumbnailUrl?: string;
  isVideo?: boolean;
  /** How many images the post carries; more than one marks it as a gallery. */
  imageCount?: number;
  /** Left out where there is nowhere to expand into, e.g. a quoted post. */
  toggleExpand?: () => void;
}

const imageRegex = /(https?:\/\/.*\.(?:png|jpg|jpeg|gif|bmp|webp|svg|ico|tiff|tif|raw|heic|heif|avif))/i;

function isImageUrl(url: string | undefined) {
  if (!url) return false;
  return imageRegex.test(url);
}


const ImageThumbnail: React.FC<ImageThumbnailProps> = (props) => {
  const { url, thumbnailUrl, isVideo, imageCount, toggleExpand } = props;
  const [brokenSrc, setBrokenSrc] = useState<string>();

  // A gallery's url is a reddit.com/gallery link, so it matches neither the
  // video branch nor `isImageUrl` and would otherwise fall through to the
  // open-in-a-new-tab anchor below — bouncing the reader off the site for a
  // post the app can show in full.
  //
  // Runs before the video branch, and keeps the play icon when `isVideo`: an
  // imageboard post can attach a webm *and* images, and the reader needs both
  // affordances — press play, and there is more than one thing here.
  if (imageCount && imageCount > 1 && (thumbnailUrl || url)) {
    return (
      <button
        onClick={toggleExpand}
        aria-label={`Show all ${imageCount} attachments`}
        className="relative cursor-pointer block w-full h-full"
      >
        <img
          alt="gallery thumbnail"
          loading="lazy"
          src={thumbnailUrl ?? url}
          className="rounded-md w-full h-full object-cover"
        />
        {isVideo && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-black/60 p-1.5">
              <PlayIcon className="h-4 w-4 text-white fill-white" />
            </span>
          </span>
        )}
        <span className="absolute bottom-0.5 right-0.5 flex items-center gap-0.5 rounded bg-black/70 px-1 py-0.5 text-[10px] font-medium text-white">
          <ImagesIcon className="h-2.5 w-2.5" />
          {imageCount}
        </span>
      </button>
    );
  }

  // A video's url points at a player page, not a file, so it must expand
  // in place rather than fall through to the open-in-new-tab branch below.
  // A link to a site whose player can be embedded plays in place too, rather
  // than sending the reader off to that site. Some serve a preview from the
  // video's id, so it gets one even when the plugin had none. Without somewhere
  // to expand into, it stays a link.
  const embed = toggleExpand ? getVideoEmbed(url) : undefined;
  if (isVideo || embed) {
    const src = thumbnailUrl ?? (embed ? videoEmbedThumbnail(embed) : url);
    if (!src && !embed) return <MessageSquareIcon className="w-full h-full p-2" />;
    return (
      <button onClick={toggleExpand} className="relative cursor-pointer block w-full h-full min-h-16 rounded-md bg-muted">
        {src && brokenSrc !== src ? (
          <img
            alt="video thumbnail"
            loading="lazy"
            src={src}
            // A guessed preview can be missing (an old Streamable video), and
            // some sites have none to guess; the play button on a plain tile
            // beats a broken image.
            onError={() => setBrokenSrc(src)}
            className="rounded-md w-full h-full object-cover"
          />
        ) : (
          <span className="sr-only">video thumbnail</span>
        )}
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="rounded-full bg-black/60 p-1.5">
            <PlayIcon className="h-4 w-4 text-white fill-white" />
          </span>
        </span>
      </button>
    );
  }

  // Attached images are always expandable, whatever their url looks like: some
  // CDNs (Bluesky's) serve images from urls without a file extension.
  if (isImageUrl(url) || (imageCount && thumbnailUrl && toggleExpand)) {
    return (
      <button onClick={toggleExpand} className="cursor-pointer block w-full h-full">
        <img
          alt={thumbnailUrl ? "thumbnail" : "image url"}
          loading="lazy"
          src={thumbnailUrl ?? url}
          className="rounded-md w-full h-full object-cover"
        />
      </button>
    );
  }

  if (thumbnailUrl) {
    return (
      <a href={url} target="_blank" className="block w-full h-full">
        <img alt="thumbnail url" loading="lazy" src={thumbnailUrl} className="rounded-md w-full h-full object-cover" />
      </a>
    );
  }

  if (url) {
    return (
      <a href={url} target="_blank" className="flex items-center justify-center w-full h-full">
        <ExternalLinkIcon className="w-full h-full p-2" />
      </a>
    );
  }

  return <MessageSquareIcon className="w-full h-full p-2" />;
};

export default ImageThumbnail;
