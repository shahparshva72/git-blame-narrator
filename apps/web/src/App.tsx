import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router";
import { LandingPage } from "@/routes/LandingPage";
import { NarrativePage } from "@/routes/NarrativePage";

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/narrative/:id" element={<NarrativePage />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
