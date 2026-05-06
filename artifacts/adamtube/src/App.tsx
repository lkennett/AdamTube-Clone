import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClerkProvider, SignIn, SignUp } from "@clerk/react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from "@/pages/Home";
import Watch from "@/pages/Watch";
import Trending from "@/pages/Trending";
import Channel from "@/pages/Channel";
import Upload from "@/pages/Upload";
import Subscriptions from "@/pages/Subscriptions";
import History from "@/pages/History";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout/Layout";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 30,
    },
  },
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;
const clerkProxyUrl = (import.meta.env.VITE_CLERK_PROXY_URL as string | undefined) || undefined;

function ClerkAuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  return (
    <Layout>
      <div className="flex min-h-[70vh] items-center justify-center">
        {mode === "sign-in" ? (
          <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
        ) : (
          <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
        )}
      </div>
    </Layout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/trending" component={Trending} />
      <Route path="/watch/:id" component={Watch} />
      <Route path="/upload" component={Upload} />
      <Route path="/channel/:userId" component={Channel} />
      <Route path="/subscriptions" component={Subscriptions} />
      <Route path="/history" component={History} />
      <Route path="/sign-in" component={() => <ClerkAuthPage mode="sign-in" />} />
      <Route path="/sign-in/*" component={() => <ClerkAuthPage mode="sign-in" />} />
      <Route path="/sign-up" component={() => <ClerkAuthPage mode="sign-up" />} />
      <Route path="/sign-up/*" component={() => <ClerkAuthPage mode="sign-up" />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppInner() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={basePath}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default function App() {
  if (!clerkKey) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={basePath}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  return (
    <ClerkProvider
      publishableKey={clerkKey}
      proxyUrl={clerkProxyUrl}
      afterSignInUrl={`${basePath}/`}
      afterSignUpUrl={`${basePath}/`}
    >
      <AppInner />
    </ClerkProvider>
  );
}
