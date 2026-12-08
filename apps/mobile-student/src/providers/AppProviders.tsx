import { useState, type ReactNode } from "react";
import { createAppQueryClient } from "@drivenet/api-client";
import { QueryClientProvider } from "@tanstack/react-query";

/** App-wide providers. The query client is the shared one (reads retry with backoff, writes never retry). */
export function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(createAppQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
