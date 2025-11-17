import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Welcome from "@/pages/welcome";
import Consent from "@/pages/consent";
import RSLQ from "@/pages/rslq";
import Activity from "@/pages/activity";
import Statistics from "@/pages/statistics";
import Admin from "@/pages/admin";
import NotFound from "@/pages/not-found";
import Navigation from "@/components/navigation";

function Router() {
  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <Navigation />
      <Switch>
        <Route path="/" component={Welcome} />
        <Route path="/consent/:sessionId" component={Consent} />
        <Route path="/rslq/:sessionId" component={RSLQ} />
        <Route path="/activity/:sessionId" component={Activity} />
        <Route path="/statistics/:sessionId" component={Statistics} />
        <Route path="/admin" component={Admin} />
        <Route component={NotFound} />
      </Switch>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
