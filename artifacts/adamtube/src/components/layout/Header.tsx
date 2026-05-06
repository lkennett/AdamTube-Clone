import { Link, useLocation } from "wouter";
import { Search, Menu, Video, Bell, User, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Show, useUser, useClerk } from "@clerk/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [, setLocation] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setLocation(`/?search=${encodeURIComponent(searchQuery.trim())}`);
      setMobileSearchOpen(false);
    }
  };

  if (mobileSearchOpen) {
    return (
      <header className="sticky top-0 z-50 flex h-14 w-full items-center bg-background px-4 gap-3">
        <Button variant="ghost" size="icon" className="rounded-full shrink-0" onClick={() => setMobileSearchOpen(false)}>
          <X className="h-5 w-5" />
        </Button>
        <form onSubmit={handleSearch} className="flex flex-1 items-center rounded-full border bg-background overflow-hidden focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all shadow-sm">
          <Input
            type="search"
            placeholder="Search"
            className="border-0 bg-transparent px-4 focus-visible:ring-0"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          <Button type="submit" variant="ghost" className="h-10 rounded-none border-l bg-muted px-5 hover:bg-muted/80">
            <Search className="h-5 w-5 text-muted-foreground" />
          </Button>
        </form>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 flex h-14 w-full items-center justify-between bg-background px-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" className="rounded-full" onClick={onMenuClick}>
          <Menu className="h-6 w-6" />
        </Button>
        <Link href="/" className="flex items-center gap-1">
          <div className="flex h-8 items-center justify-center rounded bg-primary px-2 text-primary-foreground">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" className="fill-current">
              <polygon points="8,5 18,12 8,19" />
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight">
            <span className="text-foreground">Adam</span>
            <span className="text-primary">Tube</span>
          </span>
        </Link>
      </div>

      {/* Desktop search */}
      <form onSubmit={handleSearch} className="hidden flex-1 items-center justify-center px-12 md:flex max-w-3xl">
        <div className="flex w-full items-center rounded-full border bg-background overflow-hidden focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all shadow-sm">
          <Input
            type="search"
            placeholder="Search"
            className="border-0 bg-transparent px-4 focus-visible:ring-0 rounded-l-full"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Button type="submit" variant="ghost" className="h-10 rounded-none border-l bg-muted px-6 hover:bg-muted/80">
            <Search className="h-5 w-5 text-muted-foreground" />
          </Button>
        </div>
        <Button type="button" variant="ghost" size="icon" className="ml-4 rounded-full bg-muted">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 text-foreground"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" x2="12" y1="19" y2="22"></line></svg>
        </Button>
      </form>

      <div className="flex items-center gap-2">
        {/* Mobile search icon */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden rounded-full"
          onClick={() => setMobileSearchOpen(true)}
        >
          <Search className="h-5 w-5" />
        </Button>

        <Show when="signed-in">
          <Link href="/upload">
            <Button variant="ghost" size="icon" className="rounded-full">
              <Video className="h-5 w-5" />
            </Button>
          </Link>
          <Button variant="ghost" size="icon" className="rounded-full hidden sm:flex">
            <Bell className="h-5 w-5" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full overflow-hidden ml-2 h-8 w-8">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.imageUrl} alt={user?.fullName || "User"} />
                  <AvatarFallback><User className="h-4 w-4" /></AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl">
              <div className="flex items-center justify-start gap-2 p-2">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={user?.imageUrl} alt={user?.fullName || "User"} />
                  <AvatarFallback><User className="h-5 w-5" /></AvatarFallback>
                </Avatar>
                <div className="flex flex-col space-y-0.5 leading-none">
                  <p className="font-medium text-sm">{user?.fullName}</p>
                  <p className="w-[150px] truncate text-xs text-muted-foreground">
                    @{user?.username || user?.primaryEmailAddress?.emailAddress?.split('@')[0]}
                  </p>
                </div>
              </div>
              <DropdownMenuSeparator />
              <Link href={`/channel/${user?.id}`}>
                <DropdownMenuItem className="cursor-pointer">
                  Your channel
                </DropdownMenuItem>
              </Link>
              <DropdownMenuItem className="cursor-pointer" onClick={() => signOut()}>
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Show>

        <Show when="signed-out">
          <Button variant="ghost" size="icon" className="rounded-full hidden sm:flex">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>
          </Button>
          <Link href="/sign-in">
            <Button variant="outline" className="rounded-full text-primary border-muted hover:bg-primary/10 ml-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4" />
                <span>Sign in</span>
              </div>
            </Button>
          </Link>
        </Show>
      </div>
    </header>
  );
}
