import { useUser } from "@clerk/react";
import { useGetWatchHistory } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout/Layout";
import { VideoCard } from "@/components/VideoCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { History as HistoryIcon } from "lucide-react";

export default function History() {
  const { user, isLoaded } = useUser();
  const [, setLocation] = useLocation();

  const { data: videos, isLoading } = useGetWatchHistory(
    { userId: user?.id ?? "" },
    { query: { enabled: !!user?.id } },
  );

  if (isLoaded && !user) {
    return (
      <Layout>
        <div className="flex h-[60vh] flex-col items-center justify-center text-center gap-4">
          <HistoryIcon className="h-16 w-16 text-muted-foreground" />
          <h2 className="text-2xl font-bold">Keep track of what you watch</h2>
          <p className="text-muted-foreground max-w-sm">
            Sign in to see your watch history.
          </p>
          <Button className="rounded-full mt-2" onClick={() => setLocation("/sign-in")}>
            Sign in
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <h1 className="text-2xl font-bold mb-6">Watch history</h1>

      {isLoading || !isLoaded ? (
        <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <Skeleton className="aspect-video w-full rounded-xl" />
              <div className="flex gap-3">
                <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                <div className="flex flex-col gap-2 w-full">
                  <Skeleton className="h-4 w-[90%]" />
                  <Skeleton className="h-4 w-[60%]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : videos && videos.length > 0 ? (
        <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      ) : (
        <div className="flex h-[50vh] flex-col items-center justify-center text-center gap-3">
          <HistoryIcon className="h-14 w-14 text-muted-foreground" />
          <h2 className="text-xl font-semibold">No watch history yet</h2>
          <p className="text-muted-foreground max-w-sm">
            Videos you watch will appear here.
          </p>
          <Button className="rounded-full mt-2" onClick={() => setLocation("/")}>
            Browse videos
          </Button>
        </div>
      )}
    </Layout>
  );
}
