import { useState } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} />
        {/* Overlay for mobile when sidebar is open */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 top-14 z-30 bg-black/50 sm:hidden" 
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <main className={`flex-1 transition-all ${sidebarOpen ? 'sm:ml-60' : 'sm:ml-[72px]'} p-4 sm:p-6 w-full overflow-hidden`}>
          {children}
        </main>
      </div>
    </div>
  );
}
