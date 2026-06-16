import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AdminView } from "@/components/AdminView";
import { DisplayView } from "@/components/DisplayView";

const queryClient = new QueryClient();

function MainRouter() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const isDisplay = searchParams.get("display") === "true";

  return isDisplay ? <DisplayView /> : <AdminView />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}>
          <MainRouter />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
