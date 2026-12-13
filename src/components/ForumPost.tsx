import { Post } from "@/plugintypes";
import { Avatar, AvatarImage, AvatarFallback } from "./ui/avatar";
import { Link } from "@tanstack/react-router";
import { ArrowUpIcon, ArrowDownIcon, MessageCircleIcon, ExternalLinkIcon } from "lucide-react";
import ReactTimeago from "react-timeago";
import PostLink from "./PostLink";
import React from "react";
import ImageThumbnail from "./ImageThumbnail";
import parse from 'html-react-parser';
import DOMPurify from "dompurify";
import ExpandedMedia from "./ExpandedMedia";
import { FavoriteButton } from "./FavoriteButton";
import { getVideoEmbed } from "@/lib/embeds";
import { createPostBodyParseOptions } from "@/lib/post-body-links";
import { getPostDomain } from "@/lib/post-domain";
import { usePlugins } from "@/hooks/usePlugins";
import { FullThreadLink } from "./CommentPermalink";

type Props = {
  post: Post;
  instanceId?: string;
  showFullPost?: boolean;
};

const imageRegex = /(https?:\/\/.*\.(?:png|jpg|jpeg|gif|bmp|webp|svg|ico|tiff|tif|raw|heic|heif|avif))/i;

const ForumPost: React.FC<Props> = ({ post, instanceId, showFullPost = false }) => {
  // Seeded from `showFullPost` rather than forced by it, so the media on a
  // post page can be collapsed back to its thumbnail like it can in the feed.
  const [expand, setExpand] = React.useState(showFullPost);
  // Only a reader's own click starts a player; a post page that opens
  // expanded doesn't start talking at them.
  const [userExpanded, setUserExpanded] = React.useState(false);
  const toggleExpand = () => {
    setUserExpanded(true);
    setExpand(!expand);
  };
  const isEmbed = !!getVideoEmbed(post.url);
  const numberFormatter = Intl.NumberFormat("en", { notation: "compact" });
  const sanitizer = DOMPurify.sanitize;
  const bodyParseOptions = React.useMemo(
    () => createPostBodyParseOptions(post.pluginId || ""),
    [post.pluginId],
  );
  const hasThumbnail =
    !!post.thumbnailUrl || !!post.images?.length || isEmbed || (post.url && imageRegex.test(post.url));
  const isExternal = post.url && !post.url.startsWith('/');
  const domain = getPostDomain(post.url);
  const { plugins } = usePlugins();
  const hasDomainPage =
    !!post.pluginId && !!plugins.find((p) => p.id === post.pluginId)?.hasDomain;
  // Videos may carry sources without a usable `url` (it points at a player page),
  // and a gallery's url is a reddit.com/gallery link that no regex will match.
  const hasExpandableMedia =
    !!post.videoSources?.length ||
    !!post.images?.length ||
    isEmbed ||
    (!!post.url && (post.isVideo || imageRegex.test(post.url)));
  const isMediaExpanded = expand && hasExpandableMedia;

  return (
    <div className="group relative bg-card hover:bg-accent/30 rounded-lg border border-border/50 hover:border-border transition-colors duration-150">
      <div className="flex">
        {/* Vote Column */}
        {post.score != null && (
          <div className="flex flex-col items-center justify-start gap-0.5 px-1.5 py-2.5 sm:px-2.5 sm:py-3 bg-muted/30 rounded-l-lg border-r border-border/30 min-w-[44px] sm:min-w-[52px]">
            <ArrowUpIcon className="h-4 w-4 text-muted-foreground/50" />
            <span className="text-xs font-bold text-foreground/80">
              {numberFormatter.format(post.score)}
            </span>
            <ArrowDownIcon className="h-4 w-4 text-muted-foreground/50" />
            {post.upvoteRatio != null && (
              <span className="text-[10px] text-muted-foreground/60 mt-0.5">
                {Math.round(post.upvoteRatio * 100)}%
              </span>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0 px-2.5 py-2 sm:px-3 sm:py-2.5">
          {/* Meta line — wraps so a long username or community can't push the
              card wider than a phone screen */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground mb-1">
            {post.number && (
              <span className="font-bold text-muted-foreground/50 mr-1">
                #{post.number}
              </span>
            )}
            {post.authorAvatar && (
              <Avatar className="size-4">
                <AvatarImage src={post.authorAvatar} />
                <AvatarFallback className="text-[8px] bg-primary/10 text-primary">
                  {post.authorName?.slice(0, 2)}
                </AvatarFallback>
              </Avatar>
            )}
            <Link
              to="/s/$pluginId/user/$apiId"
              className="font-medium hover:text-primary transition-colors max-w-[55%] truncate"
              params={{
                pluginId: post.pluginId || "",
                apiId: post.authorApiId || "",
              }}
            >
              {post.authorName}
            </Link>
            {post.communityName && (
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span className="text-muted-foreground/40">in</span>
                <Link
                  to={instanceId
                    ? "/s/$pluginId/i/$instanceId/c/$apiId"
                    : "/s/$pluginId/c/$apiId"
                  }
                  className="font-semibold text-primary/80 hover:text-primary transition-colors min-w-0 truncate"
                  params={{
                    pluginId: post.pluginId || "",
                    apiId: post.communityApiId || "",
                    ...(instanceId ? { instanceId } : {}),
                  }}
                >
                  {post.communityName}
                </Link>
              </span>
            )}
            {post.publishedDate && (
              <span className="inline-flex items-center gap-1.5">
                <span className="text-muted-foreground/40">·</span>
                <span className="text-muted-foreground/60">
                  <ReactTimeago date={post.publishedDate} />
                </span>
              </span>
            )}
            {post.edited && (
              <span className="text-muted-foreground/50 italic">· edited</span>
            )}
          </div>

          {/* Flair & content badges */}
          {(post.flair || post.nsfw || post.spoiler || post.locked || post.stickied) && (
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              {post.stickied && (
                <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-green-500/15 text-green-600 dark:text-green-400">
                  Pinned
                </span>
              )}
              {post.flair && (
                <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-primary/10 text-primary">
                  {post.flair}
                </span>
              )}
              {post.nsfw && (
                <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-destructive/15 text-destructive">
                  NSFW
                </span>
              )}
              {post.spoiler && (
                <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-muted text-muted-foreground">
                  Spoiler
                </span>
              )}
              {post.locked && (
                <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  Locked
                </span>
              )}
            </div>
          )}

          {/* A comment outside its thread (a search hit) names the post it
              was made on, the way HN's "on:" does, where a post has a title. */}
          {!post.title && post.postApiId && post.pluginId && (
            <div className="mb-1 text-sm leading-snug wrap-break-word">
              <span className="text-muted-foreground/60">on: </span>
              <FullThreadLink
                context={{
                  pluginId: post.pluginId,
                  postApiId: post.postApiId,
                }}
                className="font-semibold text-foreground hover:text-primary transition-colors"
              >
                {post.postTitle || "View post"}
              </FullThreadLink>
            </div>
          )}

          {/* Title */}
          {/* Inline rather than flex, so the domain follows the last word of
              a wrapped title instead of sitting in a column of its own. */}
          <div className="mb-1 leading-snug wrap-break-word">
            <PostLink
              post={post}
              isTitleLink
              className={`text-[15px] font-semibold text-foreground hover:text-primary transition-colors`}
              instanceId={instanceId}
            >
              {post.title}
            </PostLink>
            {/* One unbreakable unit, so the icon can't wrap onto a line of
                its own after the domain */}
            {(domain || isExternal) && (
              <span className="whitespace-nowrap">
                {domain && (
                  <span
                    className="ml-1.5 text-xs text-muted-foreground/70"
                    data-testid="post-domain"
                  >
                    (
                    {hasDomainPage ? (
                      <Link
                        to="/s/$pluginId/domain/$domain"
                        params={{ pluginId: post.pluginId || "", domain }}
                        className="hover:text-primary hover:underline transition-colors"
                      >
                        {domain}
                      </Link>
                    ) : (
                      domain
                    )}
                    )
                  </span>
                )}
                {isExternal && (
                  <ExternalLinkIcon className="inline-block align-baseline h-3 w-3 ml-1 text-muted-foreground/40" />
                )}
              </span>
            )}
          </div>

          {/* Body */}
          {post.body &&
            (showFullPost ? (
              <div className="md-body text-sm text-foreground/90 leading-relaxed mb-2">
                {parse(sanitizer(post.body), bodyParseOptions)}
              </div>
            ) : (
              // An inline image in a two-line teaser would swallow the clamp,
              // so the feed preview shows the text only.
              <div className="text-xs text-muted-foreground/70 line-clamp-2 leading-relaxed mb-1.5 wrap-break-word [&_img]:hidden">
                {parse(sanitizer(post.body))}
              </div>
            ))}

          {/* Expanded Media */}
          {isMediaExpanded && (
            <ExpandedMedia
              url={post.url ?? ""}
              isVideo={post.isVideo}
              videoSources={post.videoSources}
              images={post.images}
              thumbnailUrl={post.thumbnailUrl}
              alt={post.title || "Post media"}
              // Capped so a tall image doesn't push the comments a screen and a
              // half down the page.
              className="rounded-lg mb-2 max-w-full max-h-[70vh]"
              toggleExpand={toggleExpand}
              autoPlay={userExpanded}
            />
          )}

          {/* Actions — padded out to a comfortable touch target */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 -mb-1 text-xs text-muted-foreground">
            {post.numOfComments !== undefined && (
              <PostLink
                post={post}
                className="flex items-center gap-1 py-1.5 hover:text-primary transition-colors font-medium"
                instanceId={instanceId}
              >
                <MessageCircleIcon className="h-3.5 w-3.5" />
                <span>{numberFormatter.format(post.numOfComments)} comments</span>
              </PostLink>
            )}

            {!showFullPost && post.originalUrl && (
              <a
                href={post.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View original"
                className="flex items-center gap-1 py-1.5 hover:text-primary transition-colors font-medium"
              >
                <ExternalLinkIcon className="h-3.5 w-3.5" />
                {/* The icon carries the meaning; the word is what pushes the
                    row onto a second line next to a thumbnail on a phone. */}
                <span className="hidden sm:inline">original</span>
              </a>
            )}

            {post.pluginId && post.apiId && (
              <FavoriteButton
                type="post"
                item={post}
                pluginId={post.pluginId}
                size="sm"
                className="h-7 w-7 text-muted-foreground hover:text-primary"
              />
            )}
          </div>
        </div>

        {/* Thumbnail — dropped once the media is expanded below, where it would
            only be the same picture twice, eating width a phone can't spare */}
        {hasThumbnail && !isMediaExpanded && (
          <div className="shrink-0 p-2 pl-0 sm:p-2.5 sm:pl-0">
            <div className="rounded-md size-16 sm:size-[72px] bg-muted/40 overflow-hidden ring-1 ring-border/30">
              <ImageThumbnail
                url={post.url}
                thumbnailUrl={post.thumbnailUrl}
                isVideo={post.isVideo}
                imageCount={post.images?.length}
                toggleExpand={toggleExpand}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ForumPost;
