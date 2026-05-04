import { useGetTrendingVideos, useGetFeedStats } from "@workspace/api-client-react";
import { Layout } from "@/components/layout/Layout";
import { VideoCard } from "@/components/VideoCard";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp } from "lucide-react";
import { formatViewCount } from "@/lib/format-utils";

export default function Trending() {
  const { data: videos, isLoading } = useGetTrendingVideos();
  const { data: stats } = useGetFeedStats();

  return (
    <Layout>
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <TrendingUp className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Trending</h1>
            <p className="text-sm text-muted-foreground">
              {stats ? `${formatViewCount(stats.totalVideos)} videos · ${formatViewCount(stats.totalViews)} total views` : "Most-watched videos"}
            </p>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            {[
              { label: "Videos", value: formatViewCount(stats.totalVideos) },
              { label: "Total Views", value: formatViewCount(stats.totalViews) },
              { label: "Total Likes", value: formatViewCount(stats.totalLikes) },
              { label: "Members", value: formatViewCount(stats.totalMembers) },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl bg-muted/60 p-4 text-center">
                <p className="text-2xl font-bold text-primary">{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : videos && videos.length > 0 ? (
          <div className="space-y-4">
            {videos.map((video, index) => (
              <div key={video.id} className="flex items-start gap-4">
                <span className="text-2xl font-bold text-muted-foreground/50 w-8 shrink-0 mt-8">
                  {index + 1}
                </span>
                <div className="flex-1">
                  <VideoCard video={video} layout="list" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-[40vh] flex-col items-center justify-center text-center">
            <TrendingUp className="h-12 w-12 text-muted-foreground mb-3" />
            <h2 className="text-xl font-semibold">No videos yet</h2>
            <p className="text-muted-foreground mt-1">Upload some videos to see trending content</p>
          </div>
        )}
      </div>
    </Layout>
  );
}
