import React from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import { AppLayout } from "@/components/layout";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import ServersList from "@/pages/servers/index";
import ServerManager from "@/pages/servers/[id]";
import NodesList from "@/pages/nodes";
import UsersList from "@/pages/users";
import PanelSettings from "@/pages/panel";
import Profile from "@/pages/profile";

const NotFound = () => <AppLayout><div>Not Found</div></AppLayout>;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/" component={() => <AppLayout><Dashboard /></AppLayout>} />
      <Route path="/servers" component={() => <AppLayout><ServersList /></AppLayout>} />
      <Route path="/servers/:id" component={() => <AppLayout><ServerManager /></AppLayout>} />
      <Route path="/nodes" component={() => <AppLayout><NodesList /></AppLayout>} />
      <Route path="/users" component={() => <AppLayout><UsersList /></AppLayout>} />
      <Route path="/panel" component={() => <AppLayout><PanelSettings /></AppLayout>} />
      <Route path="/profile" component={() => <AppLayout><Profile /></AppLayout>} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
