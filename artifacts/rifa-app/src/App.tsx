import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { Route, Switch, Router as WouterRouter, useLocation, Redirect } from 'wouter';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';

import NotFound from '@/pages/not-found';
import Home from '@/pages/public/home';
import RaffleDetail from '@/pages/public/raffle-detail';
import Checkout from '@/pages/public/checkout';
import MisNumeros from '@/pages/public/mis-numeros';

import AdminDashboard from '@/pages/admin/dashboard';
import AdminRaffles from '@/pages/admin/raffles';
import AdminRaffleForm from '@/pages/admin/raffle-form';
import AdminOrders from '@/pages/admin/orders';
import AdminOrderDetail from '@/pages/admin/order-detail';
import AdminDraw from '@/pages/admin/draw';
import AdminSettings from '@/pages/admin/settings';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const isMockApi = import.meta.env.VITE_USE_MOCK_API === "true";
const clerkPubKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || "/" : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(348 83% 47%)",
    colorBackground: "hsl(40 33% 98%)",
    colorInput: "hsl(0 0% 100%)",
    colorForeground: "hsl(20 20% 15%)",
    colorMutedForeground: "hsl(30 10% 40%)",
    colorNeutral: "hsl(35 15% 85%)",
    colorDanger: "hsl(0 84% 60%)",
    colorInputForeground: "hsl(20 20% 15%)",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    borderRadius: "12px",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden border border-border shadow-xl",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none p-8",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none border-t border-border bg-muted/20",
    headerTitle: "font-display text-2xl font-bold text-foreground",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButtonText: "font-medium text-foreground",
    formFieldLabel: "text-foreground font-medium",
    footerActionLink: "text-primary hover:text-primary/80 font-bold",
    footerActionText: "text-muted-foreground",
    dividerText: "text-muted-foreground text-xs uppercase tracking-wider",
    identityPreviewEditButton: "text-primary",
    formFieldSuccessText: "text-green-600",
    alertText: "text-destructive",
    formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary/90 h-12 font-bold text-lg rounded-xl",
    formFieldInput: "h-11 rounded-lg border-border bg-white text-foreground focus:ring-2 focus:ring-primary focus:border-transparent",
  }
};

function SignInPage() {
  if (isMockApi && !clerkPubKey) return <Redirect to="/admin" />;

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-muted/20 px-4 py-12">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} fallbackRedirectUrl={`${basePath}/admin`} />
    </div>
  );
}

function SignUpPage() {
  if (isMockApi && !clerkPubKey) return <Redirect to="/admin" />;

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-muted/20 px-4 py-12">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} fallbackRedirectUrl={`${basePath}/admin`} />
    </div>
  );
}

function AdminGuard({ children }: { children: React.ReactNode }) {
  if (isMockApi && !clerkPubKey) return <>{children}</>;

  const { user, isLoaded, isSignedIn } = useUser();
  
  if (!isLoaded) return <div className="min-h-screen flex items-center justify-center">Cargando...</div>;
  if (!isSignedIn) return <Redirect to="/sign-in" />;
  
  const email = user.primaryEmailAddress?.emailAddress || "";
  if (!email.includes("admin") && email !== "admin@rifa.cr") {
    return <Redirect to="/" />;
  }
  
  return <>{children}</>;
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/raffle/:id" component={RaffleDetail} />
      <Route path="/raffle/:id/checkout" component={Checkout} />
      <Route path="/mis-numeros" component={MisNumeros} />
      
      <Route path="/sign-in/*?" component={SignInPage} />
      <Route path="/sign-up/*?" component={SignUpPage} />

      <Route path="/admin">
        <AdminGuard><AdminDashboard /></AdminGuard>
      </Route>
      <Route path="/admin/raffles">
        <AdminGuard><AdminRaffles /></AdminGuard>
      </Route>
      <Route path="/admin/raffles/new">
        <AdminGuard><AdminRaffleForm /></AdminGuard>
      </Route>
      <Route path="/admin/raffles/:id/edit">
        <AdminGuard><AdminRaffleForm /></AdminGuard>
      </Route>
      <Route path="/admin/orders">
        <AdminGuard><AdminOrders /></AdminGuard>
      </Route>
      <Route path="/admin/orders/:id">
        <AdminGuard><AdminOrderDetail /></AdminGuard>
      </Route>
      <Route path="/admin/orders/:id/draw">
        <AdminGuard><AdminDraw /></AdminGuard>
      </Route>
      <Route path="/admin/settings">
        <AdminGuard><AdminSettings /></AdminGuard>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function AppContent() {
  return (
    <QueryClientProvider client={queryClient}>
      {clerkPubKey ? <ClerkQueryClientCacheInvalidator /> : null}
      <TooltipProvider>
        <Router />
      </TooltipProvider>
      <Toaster />
    </QueryClientProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      {clerkPubKey ? (
        <ClerkProvider
          publishableKey={clerkPubKey}
          proxyUrl={clerkProxyUrl}
          appearance={clerkAppearance}
          signInUrl={`${basePath}/sign-in`}
          signUpUrl={`${basePath}/sign-up`}
        >
          <AppContent />
        </ClerkProvider>
      ) : (
        <AppContent />
      )}
    </WouterRouter>
  );
}

export default App;