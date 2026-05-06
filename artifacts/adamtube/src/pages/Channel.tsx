import { useParams, useLocation } from "wouter";
import {
  useListVideos,
  useGetSubscriptionStatus,
  useToggleSubscription,
  getGetSubscriptionStatusQueryKey,
} from "@workspace/api-client-react";
import { useUser } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout/Layout";
import { VideoCard } from "@/components/VideoCard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Video } from "lucide-react";
import { formatViewCount } from "@/lib/format-utils";

export default function Channel() {
  const { userId } = useParams<{ userId: string }>();
  const [, setLocation] = useLocation();
  const { user: currentUser } = useUser();
  const queryClient = useQueryClient();

  const { data: videos, isLoading } = useListVideos(
    { userId },
    { query: { enabled: !!userId } },
  );

  const { data: subStatus, refetch: refetchSub } = useGetSubscriptionStatus(
    userId ?? "",
    currentUser ? { subscriberId: currentUser.id } : {},
    { query: { enabled: !!userId } },
  );

  const toggleSub = useToggleSubscription();

  const channelName = videos?.[0]?.userName ?? "Channel";
  const channelAvatar = videos?.[0]?.userAvatarUrl ?? null;
  const totalViews = videos?.reduce((sum, v) => sum + v.viewCount, 0) ?? 0;
  const isOwnChannel = currentUser?.id === userId;
  const isSubscribed = subStatus?.subscribed ?? false;
  const subscriberCount = subStatus?.subscriberCount ?? 0;

  const handleSubscribe = () => {
    if (!currentUser) { setLocation("/sign-in"); return; }
    if (!userId || isOwnChannel) return;
    toggleSub.mutate(
      { userId, data: { subscriberId: currentUser.id, subscribe: !isSubscribed } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSubscriptionStatusQueryKey(userId) });
          refetchSub();
        },
      },
    );
  };

  return (
    <Layout>
      {/* Channel banner */}
      <div className="w-full h-32 sm:h-40 rounded-xl bg-gradient-to-r from-primary/30 via-primary/20 to-primary/10 mb-0" />

      {/* Channel info */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 px-4 -mt-10 mb-8">
        <Avatar className="h-20 w-20 sm:h-24 sm:w-24 border-4 border-background shadow-lg">
          <AvatarImage src={channelAvatar || undefined} alt={channelName} />
          <AvatarFallback className="text-3xl bg-primary/10 text-primary">
            {channelName.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{channelName}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {formatViewCount(videos?.length ?? 0)} videos
            &nbsp;·&nbsp;
            {formatViewCount(totalViews)} views
            &nbsp;·&nbsp;
            {formatViewCount(subscriberCount)} subscribers
          </p>
        </div>
        {isOwnChannel ? (
          <Button className="rounded-full" onClick={() => setLocation("/upload")}>
            Upload video
          </Button>
        ) : (
          <Button
            className={`rounded-full px-6 font-semibold ${
              isSubscribed
                ? "bg-muted text-foreground hover:bg-muted/80"
                : "bg-foreground text-background hover:bg-foreground/90"
            }`}
            onClick={handleSubscribe}
            disabled={toggleSub.isPending}
          >
            {isSubscribed ? "Subscribed" : "Subscribe"}
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-6 border-b mb-6">
        <button className="pb-3 text-sm font-semibold border-b-2 border-foreground -mb-px">
          Videos
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <Skeleton className="aspect-video w-full rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : videos && videos.length > 0 ? (
        <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      ) : (
        <div className="flex h-[40vh] flex-col items-center justify-center text-center">
          <Video className="h-12 w-12 text-muted-foreground mb-3" />
          <h2 className="text-xl font-semibold">No videos yet</h2>
          {isOwnChannel ? (
            <Button className="mt-4 rounded-full" onClick={() => setLocation("/upload")}>
              Upload your first video
            </Button>
          ) : (
            <p className="text-muted-foreground mt-1">This channel hasn't uploaded any videos yet</p>
          )}
        </div>
      )}
    </Layout>
  );
}
