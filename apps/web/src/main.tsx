import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configureApi, configureAuth } from "@lovia/api";
import "./index.css";
import "./theme";
import App from "./App.tsx";
import { About } from "./components/about.tsx";
import "./desktop.css";

configureApi(window.location.origin);
configureAuth(window.location.origin);

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
const about = /^\/about\/?$/.test(window.location.pathname);

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            {about ? <About /> : <App />}
        </QueryClientProvider>
    </StrictMode>,
);
