import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetVideo,
  useGetVideoComments,
  useIncrementViewCount,
  useToggleVideoLike,
  useCreateComment,
  useDeleteVideo,
  useUpdateVideo,
  useListVideos,
  useGetSubscriptionStatus,
  useToggleSubscription,
  getGetVideoQueryKey,
  getGetVideoCommentsQueryKey,
  getListVideosQueryKey,
  getGetSubscriptionStatusQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Show, useUser } from "@clerk/react";
import { Layout } from "@/components/layout/Layout";
import { VideoCard } from "@/components/VideoCard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ThumbsUp, Share2, MoreVertical, Trash2, Pencil, Gauge } from "lucide-react";
import { formatViewCount, formatTimeAgo } from "@/lib/format-utils";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export default function Watch() {
  const { id } = useParams<{ id: string }>();
  const videoId = parseInt(id || "0");
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { user } = useUser();
  const [comment, setComment] = useState("");
  const [liked, setLiked] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewIncrementedRef = useRef(false);

  const { data: video, isLoading } = useGetVideo(videoId, {
    query: { enabled: !!videoId, queryKey: getGetVideoQueryKey(videoId) },
  });
  const { data: comments } = useGetVideoComments(videoId, {
    query: { enabled: !!videoId, queryKey: getGetVideoCommentsQueryKey(videoId) },
  });
  const { data: allVideos } = useListVideos();
  const incrementView = useIncrementViewCount();
  const toggleLike = useToggleVideoLike();
  const createComment = useCreateComment();
  const deleteVideo = useDeleteVideo();
  const updateVideo = useUpdateVideo();

  const isOwner = !!user && video?.userId === user.id;
  const channelUserId = video?.userId ?? "";

  const { data: subStatus, refetch: refetchSub } = useGetSubscriptionStatus(
    channelUserId,
    user ? { subscriberId: user.id } : {},
    { query: { enabled: !!channelUserId } },
  );
  const toggleSub = useToggleSubscription();

  const handleSubscribe = () => {
    if (!user) { setLocation("/sign-in"); return; }
    if (!channelUserId || isOwner) return;
    toggleSub.mutate(
      { userId: channelUserId, data: { subscriberId: user.id, subscribe: !subStatus?.subscribed } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSubscriptionStatusQueryKey(channelUserId) });
          refetchSub();
        },
      },
    );
  };

  useEffect(() => {
    if (videoId && !viewIncrementedRef.current) {
      viewIncrementedRef.current = true;
      incrementView.mutate(
        { id: videoId, data: user ? { userId: user.id } : undefined },
        { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetVideoQueryKey(videoId) }) },
      );
    }
  }, [videoId]);

  // Reset state when video changes
  useEffect(() => {
    viewIncrementedRef.current = false;
    setLiked(false);
    setComment("");
    setShowFullDesc(false);
    setPlaybackSpeed(1);
    if (videoRef.current) videoRef.current.playbackRate = 1;
  }, [videoId]);

  // Keyboard shortcuts
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const vid = videoRef.current;
    if (!vid) return;
    switch (e.key) {
      case " ":
      case "k":
        e.preventDefault();
        vid.paused ? vid.play() : vid.pause();
        break;
      case "ArrowLeft":
        e.preventDefault();
        vid.currentTime = Math.max(0, vid.currentTime - 5);
        break;
      case "ArrowRight":
        e.preventDefault();
        vid.currentTime = Math.min(vid.duration, vid.currentTime + 5);
        break;
      case "f":
        e.preventDefault();
        if (document.fullscreenElement) document.exitFullscreen();
        else vid.requestFullscreen();
        break;
      case "m":
        e.preventDefault();
        vid.muted = !vid.muted;
        break;
    }
  }, []);

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) videoRef.current.playbackRate = speed;
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLike = () => {
    if (!user) { setLocation("/sign-in"); return; }
    const newLiked = !liked;
    setLiked(newLiked);
    toggleLike.mutate(
      { id: videoId, data: { userId: user.id, liked: newLiked } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetVideoQueryKey(videoId) }) },
    );
  };

  const handleDelete = () => {
    deleteVideo.mutate(
      { id: videoId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListVideosQueryKey() });
          setLocation("/");
        },
      },
    );
  };

  const openEditDialog = () => {
    setEditTitle(video?.title ?? "");
    setEditDescription(video?.description ?? "");
    setShowEditDialog(true);
  };

  const handleEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    updateVideo.mutate(
      { id: videoId, data: { title: editTitle.trim(), description: editDescription.trim() || null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetVideoQueryKey(videoId) });
          queryClient.invalidateQueries({ queryKey: getListVideosQueryKey() });
          setShowEditDialog(false);
        },
      },
    );
  };

  const handleComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !comment.trim()) return;
    createComment.mutate(
      {
        id: videoId,
        data: {
          userId: user.id,
          userName: user.fullName || user.username || "User",
          userAvatarUrl: user.imageUrl || null,
          text: comment.trim(),
        },
      },
      {
        onSuccess: () => {
          setComment("");
          queryClient.invalidateQueries({ queryKey: getGetVideoCommentsQueryKey(videoId) });
        },
      },
    );
  };

  const suggestedVideos = allVideos?.filter((v) => v.id !== videoId).slice(0, 12) ?? [];

  if (isLoading) {
    return (
      <Layout>
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1 min-w-0">
            <Skeleton className="w-full aspect-video rounded-xl" />
            <Skeleton className="h-7 w-3/4 mt-4" />
            <Skeleton className="h-5 w-1/2 mt-2" />
          </div>
          <div className="w-full lg:w-[400px] shrink-0 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </Layout>
    );
  }

  if (!video) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[60vh] text-center">
          <h2 className="text-2xl font-bold">Video not found</h2>
          <Button className="mt-4" onClick={() => setLocation("/")}>Go Home</Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Video player */}
          <div className="w-full aspect-video bg-black rounded-xl overflow-hidden">
            <video
              ref={videoRef}
              key={video.videoPath}
              className="w-full h-full"
              controls
              autoPlay
              preload="metadata"
            >
              <source src={`/api/storage${video.videoPath}`} />
              Your browser does not support the video tag.
            </video>
          </div>

          {/* Title */}
          <h1 className="mt-4 text-xl font-semibold leading-tight">{video.title}</h1>

          {/* Meta row */}
          <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar
                className="h-10 w-10 cursor-pointer"
                onClick={() => setLocation(`/channel/${video.userId}`)}
              >
                <AvatarImage src={video.userAvatarUrl || undefined} alt={video.userName} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {video.userName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <p
                  className="font-semibold text-sm cursor-pointer hover:opacity-80"
                  onClick={() => setLocation(`/channel/${video.userId}`)}
                >
                  {video.userName}
                </p>
                {subStatus !== undefined && (
                  <p className="text-xs text-muted-foreground">
                    {formatViewCount(subStatus.subscriberCount)} subscribers
                  </p>
                )}
              </div>
              {!isOwner && (
                <Button
                  variant="ghost"
                  className={`rounded-full px-5 font-semibold ml-2 ${
                    subStatus?.subscribed
                      ? "bg-muted text-foreground hover:bg-muted/80"
                      : "bg-foreground text-background hover:bg-foreground/90"
                  }`}
                  onClick={handleSubscribe}
                  disabled={toggleSub.isPending}
                >
                  {subStatus?.subscribed ? "Subscribed" : "Subscribe"}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant={liked ? "default" : "outline"}
                className="rounded-full gap-2 px-4"
                onClick={handleLike}
              >
                <ThumbsUp className="h-4 w-4" />
                <span>{formatViewCount(video.likeCount)}</span>
              </Button>
              <Button variant="outline" className="rounded-full gap-2 px-4" onClick={handleShare}>
                <Share2 className="h-4 w-4" />
                {copied ? "Copied!" : "Share"}
              </Button>

              {/* Speed control */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="rounded-full gap-2 px-4">
                    <Gauge className="h-4 w-4" />
                    {playbackSpeed === 1 ? "Speed" : `${playbackSpeed}×`}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-xl w-32">
                  {SPEEDS.map((s) => (
                    <DropdownMenuItem
                      key={s}
                      className={`cursor-pointer justify-between ${s === playbackSpeed ? "font-semibold text-primary" : ""}`}
                      onClick={() => handleSpeedChange(s)}
                    >
                      {s === 1 ? "Normal" : `${s}×`}
                      {s === playbackSpeed && <span className="text-primary">✓</span>}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* ⋮ menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-xl w-48">
                  {isOwner ? (
                    <>
                      <DropdownMenuItem className="cursor-pointer gap-2" onClick={openEditDialog}>
                        <Pencil className="h-4 w-4" />
                        Edit video
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="cursor-pointer text-destructive focus:text-destructive gap-2"
                        onClick={() => setShowDeleteDialog(true)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete video
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <DropdownMenuItem className="cursor-pointer gap-2 text-muted-foreground" disabled>
                      No actions available
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Description box */}
          <div
            className="mt-4 rounded-xl bg-muted/60 p-4 cursor-pointer"
            onClick={() => setShowFullDesc(!showFullDesc)}
          >
            <p className="text-sm font-medium">
              {formatViewCount(video.viewCount)} views &nbsp;•&nbsp; {formatTimeAgo(video.createdAt)}
            </p>
            <p className={`mt-2 text-sm text-foreground/80 whitespace-pre-wrap ${showFullDesc ? "" : "line-clamp-2"}`}>
              {video.description || "No description."}
            </p>
            <p className="text-sm font-semibold mt-1">{showFullDesc ? "Show less" : "...more"}</p>
          </div>

          {/* Keyboard shortcut hint */}
          <p className="mt-2 text-xs text-muted-foreground px-1">
            Keyboard: <kbd className="px-1 py-0.5 rounded bg-muted text-xs">Space</kbd> play/pause &nbsp;
            <kbd className="px-1 py-0.5 rounded bg-muted text-xs">←</kbd><kbd className="px-1 py-0.5 rounded bg-muted text-xs">→</kbd> seek 5s &nbsp;
            <kbd className="px-1 py-0.5 rounded bg-muted text-xs">F</kbd> fullscreen &nbsp;
            <kbd className="px-1 py-0.5 rounded bg-muted text-xs">M</kbd> mute
          </p>

          {/* Comments */}
          <div className="mt-8">
            <h2 className="text-lg font-semibold mb-4">{video.commentCount} Comments</h2>

            <Show when="signed-in">
              <form onSubmit={handleComment} className="flex gap-3 mb-6">
                <Avatar className="h-9 w-9 shrink-0">
                  <AvatarImage src={user?.imageUrl} />
                  <AvatarFallback>{user?.fullName?.charAt(0) || "U"}</AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-2">
                  <Textarea
                    placeholder="Add a comment..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="resize-none rounded-none border-x-0 border-t-0 border-b focus-visible:ring-0 bg-transparent px-0 text-sm min-h-[40px]"
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" className="rounded-full" onClick={() => setComment("")}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="rounded-full bg-primary hover:bg-primary/90 text-white"
                      disabled={!comment.trim() || createComment.isPending}
                    >
                      Comment
                    </Button>
                  </div>
                </div>
              </form>
            </Show>

            <Show when="signed-out">
              <div className="mb-6">
                <Button variant="outline" className="rounded-full" onClick={() => setLocation("/sign-in")}>
                  Sign in to comment
                </Button>
              </div>
            </Show>

            <div className="space-y-5">
              {comments?.map((c) => (
                <div key={c.id} className="flex gap-3">
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarImage src={c.userAvatarUrl || undefined} />
                    <AvatarFallback className="text-xs">{c.userName.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{c.userName}</span>
                      <span className="text-xs text-muted-foreground">{formatTimeAgo(c.createdAt)}</span>
                    </div>
                    <p className="text-sm mt-1">{c.text}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Button variant="ghost" size="sm" className="h-7 px-2 rounded-full gap-1 text-xs">
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {!comments?.length && (
                <p className="text-muted-foreground text-sm">No comments yet. Be the first!</p>
              )}
            </div>
          </div>
        </div>

        {/* Suggested sidebar */}
        <div className="w-full lg:w-[400px] shrink-0">
          <div className="space-y-3">
            {suggestedVideos.map((v) => (
              <VideoCard key={v.id} video={v} layout="list" />
            ))}
          </div>
        </div>
      </div>

      {/* Edit dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit video</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Video title"
                required
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Video description"
                rows={4}
                className="resize-none"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="rounded-full" onClick={() => setShowEditDialog(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-full bg-primary hover:bg-primary/90 text-white"
                disabled={!editTitle.trim() || updateVideo.isPending}
              >
                {updateVideo.isPending ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this video?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <span className="font-medium text-foreground">"{video.title}"</span> and all its comments. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-destructive text-white hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={deleteVideo.isPending}
            >
              {deleteVideo.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
