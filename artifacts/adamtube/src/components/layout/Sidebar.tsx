import { Home, Flame, PlaySquare, Clock, ThumbsUp, History, PlayCircle, FolderClock, User } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Show } from "@clerk/react";

interface SidebarProps {
  isOpen: boolean;
}

export function Sidebar({ isOpen }: SidebarProps) {
  const [location] = useLocation();

  const mainLinks = [
    { icon: Home, label: "Home", href: "/" },
    { icon: Flame, label: "Trending", href: "/trending" },
    { icon: PlaySquare, label: "Subscriptions", href: "/subscriptions" },
  ];

  const libraryLinks = [
    { icon: History, label: "History", href: "/history" },
    { icon: PlayCircle, label: "Your videos", href: "/upload" },
    { icon: Clock, label: "Watch later", href: "#" },
    { icon: ThumbsUp, label: "Liked videos", href: "#" },
  ];

  if (!isOpen) {
    return (
      <aside className="hidden w-[72px] flex-col items-center gap-6 pt-4 sm:flex fixed top-14 left-0 bottom-0 overflow-y-auto bg-background z-40">
        {mainLinks.map((link) => (
          <Link key={link.label} href={link.href} className="flex flex-col items-center gap-1 text-foreground/80 hover:text-foreground">
            <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg hover:bg-muted", location === link.href && "bg-muted")}>
              <link.icon className="h-6 w-6" strokeWidth={location === link.href ? 2.5 : 1.5} />
            </div>
            <span className="text-[10px]">{link.label}</span>
          </Link>
        ))}
        <Show when="signed-in">
          <Link href="/upload" className="flex flex-col items-center gap-1 text-foreground/80 hover:text-foreground">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-muted">
              <FolderClock className="h-6 w-6" strokeWidth={1.5} />
            </div>
            <span className="text-[10px]">You</span>
          </Link>
        </Show>
      </aside>
    );
  }

  return (
    <aside className="fixed top-14 left-0 bottom-0 z-40 w-60 overflow-y-auto bg-background border-r sm:border-transparent transition-transform duration-300">
      <div className="flex flex-col py-3">
        <div className="px-3 pb-3 border-b">
          {mainLinks.map((link) => (
            <Link key={link.label} href={link.href} className={cn(
              "flex items-center gap-4 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted transition-colors",
              location === link.href ? "bg-muted font-semibold" : "font-normal text-foreground/90"
            )}>
              <link.icon className="h-5 w-5" strokeWidth={location === link.href ? 2.5 : 1.5} />
              {link.label}
            </Link>
          ))}
        </div>

        <div className="px-3 py-3 border-b">
          <h3 className="px-3 py-2 text-base font-semibold">You</h3>
          {libraryLinks.map((link) => (
            <Link key={link.label} href={link.href} className={cn(
              "flex items-center gap-4 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted transition-colors",
              location === link.href ? "bg-muted font-semibold" : "font-normal text-foreground/90"
            )}>
              <link.icon className="h-5 w-5" strokeWidth={location === link.href ? 2.5 : 1.5} />
              {link.label}
            </Link>
          ))}
        </div>

        <Show when="signed-out">
          <div className="px-6 py-4 border-b">
            <p className="text-sm mb-3">Sign in to like videos, comment, and subscribe.</p>
            <Link href="/sign-in">
              <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/10">
                <User className="h-5 w-5" />
                Sign in
              </div>
            </Link>
          </div>
        </Show>
      </div>
    </aside>
  );
}
