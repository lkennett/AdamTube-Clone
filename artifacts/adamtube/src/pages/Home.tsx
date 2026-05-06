import { useListVideos } from "@workspace/api-client-react";
import { Layout } from "@/components/layout/Layout";
import { VideoCard } from "@/components/VideoCard";
import { Skeleton } from "@/components/ui/skeleton";
import { useSearch } from "wouter";

export default function Home() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const searchQuery = params.get("search") || undefined;

  const { data: videos, isLoading } = useListVideos(
    searchQuery ? { search: searchQuery } : {},
  );

  return (
    <Layout>
      <div className="mb-6 flex flex-wrap gap-3">
        {["All", "Gaming", "Music", "Live", "Mixes", "Comedy", "Podcasts"].map((tag, i) => (
          <div 
            key={i} 
            className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer transition-colors ${
              i === 0 ? "bg-foreground text-background" : "bg-muted text-foreground hover:bg-muted/80"
            }`}
          >
            {tag}
          </div>
        ))}
      </div>
      
      {isLoading ? (
        <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 15 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <Skeleton className="aspect-video w-full rounded-xl" />
              <div className="flex gap-3">
                <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                <div className="flex flex-col gap-2 w-full">
                  <Skeleton className="h-4 w-[90%]" />
                  <Skeleton className="h-4 w-[60%]" />
                  <Skeleton className="h-3 w-[40%]" />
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
        <div className="flex h-[50vh] flex-col items-center justify-center text-center">
          <h2 className="text-2xl font-bold">No videos yet</h2>
          <p className="text-muted-foreground mt-2">Upload a video to get started</p>
        </div>
      )}
    </Layout>
  );
}
