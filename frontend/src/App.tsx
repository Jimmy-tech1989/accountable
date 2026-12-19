import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Route, Routes } from "react-router";
import { usePersonId } from "./auth";
import { Layout } from "./components/Layout";
import { ContactPage } from "./features/contacts/ContactPage";
import { ContactsPage } from "./features/contacts/ContactsPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { DealPage } from "./features/deals/DealPage";
import { DealsPage } from "./features/deals/DealsPage";
import { OrganizationPage } from "./features/organizations/OrganizationPage";
import { OrganizationsPage } from "./features/organizations/OrganizationsPage";
import { PipelinePage } from "./features/pipeline/PipelinePage";
import { SignInPage } from "./features/sign-in/SignInPage";
import { NotFound } from "./NotFound";

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // R2: with no connection, loading and saving fail with a message instead of waiting in silence.
      queries: {
        networkMode: "always",
        retry: false,
        refetchOnWindowFocus: true,
        // Off by default with networkMode "always".
        refetchOnReconnect: true,
        staleTime: 5_000,
      },
      mutations: { networkMode: "always" },
    },
  });
}

/** The sign-in screen takes the place of the page asked for, at the same address (R54). */
export default function App() {
  const personId = usePersonId();
  return personId ? <SignedIn key={personId} /> : <SignInPage />;
}

/** Each sign-in starts with nothing loaded, so nobody sees what the last person had (R56). */
function SignedIn() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <Pages />
    </QueryClientProvider>
  );
}

function Pages() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route path="deals" element={<DealsPage />} />
        <Route path="deals/:id" element={<DealPage />} />
        <Route path="contacts" element={<ContactsPage />} />
        <Route path="contacts/:id" element={<ContactPage />} />
        <Route path="organizations" element={<OrganizationsPage />} />
        <Route path="organizations/:id" element={<OrganizationPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
