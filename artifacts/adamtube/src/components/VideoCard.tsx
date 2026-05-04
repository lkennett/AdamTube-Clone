import { Link } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatTimeAgo, formatDuration, formatViewCount } from "@/lib/format-utils";
import type { Video } from "@workspace/api-client-react";

interface VideoCardProps {
  video: Video;
  layout?: "grid" | "list";
}

export function VideoCard({ video, layout = "grid" }: VideoCardProps) {
  const isList = layout === "list";
  
  return (
    <Link href={`/watch/${video.id}`} className={`group flex ${isList ? "flex-row gap-4" : "flex-col gap-3"} cursor-pointer`}>
      <div className={`relative overflow-hidden rounded-xl bg-muted ${isList ? "w-[160px] sm:w-[240px] md:w-[360px] shrink-0 aspect-video" : "w-full aspect-video"}`}>
        <img 
          src={video.thumbnailPath ? `/api/storage${video.thumbnailPath}` : `https://picsum.photos/seed/${video.id}/640/360`} 
          alt={video.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-xs font-medium text-white">
          {formatDuration(video.duration || 125)}
        </div>
      </div>
      
      <div className={`flex gap-3 ${isList ? "flex-col justify-start" : "mt-0"}`}>
        {!isList && (
          <Avatar className="h-9 w-9 shrink-0 mt-0.5">
            <AvatarImage src={video.userAvatarUrl || undefined} alt={video.userName} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs">{video.userName.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
        )}
        
        <div className="flex flex-col">
          <h3 className={`font-semibold leading-tight text-foreground line-clamp-2 ${isList ? "text-sm sm:text-base md:text-lg mb-1" : "text-sm"}`} title={video.title}>
            {video.title}
          </h3>
          
          <div className={`flex text-muted-foreground text-xs ${isList ? "flex-col sm:flex-row sm:items-center sm:gap-2 mt-1" : "flex-col mt-1"}`}>
            <span className="hover:text-foreground transition-colors line-clamp-1">{video.userName}</span>
            {isList && <span className="hidden sm:inline">•</span>}
            <div className="flex items-center">
              <span>{formatViewCount(video.viewCount)} views</span>
              <span className="mx-1">•</span>
              <span>{formatTimeAgo(video.createdAt)}</span>
            </div>
          </div>
          
          {isList && video.description && (
            <p className="mt-2 text-xs text-muted-foreground line-clamp-2 hidden md:block">
              {video.description}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
