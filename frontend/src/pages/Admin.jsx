import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Show, UserButton, useAuth, useUser } from "@clerk/react";
import { Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorText } from "@/lib/api";
import { AdminQuotes } from "@/components/admin/AdminQuotes";
import { AdminCatalog } from "@/components/admin/AdminCatalog";
import { AdminInsights } from "@/components/admin/AdminInsights";

const Dashboard = () => {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [state, setState] = useState({ loading: true, error: "", forbidden: false });

  const authed = useCallback(async () => ({ headers: { Authorization: `Bearer ${await getToken()}` } }), [getToken]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await api.get("/admin/me", await authed());
        if (alive) setState({ loading: false, error: "", forbidden: false });
      } catch (e) {
        if (alive) setState({ loading: false, error: errorText(e, "Could not verify access."), forbidden: e?.response?.status === 403 });
      }
    })();
    return () => { alive = false; };
  }, [authed]);

  if (state.loading) return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (state.error) {
    return (
      <div data-testid="admin-no-access" className="mx-auto max-w-lg px-4 py-24 text-center">
        <p className="font-display text-3xl font-bold">{state.forbidden ? "No admin access" : "Something went wrong"}</p>
        <p className="mt-3 text-[#556070]">{state.forbidden ? `${user?.primaryEmailAddress?.emailAddress || "This account"} isn't on the Sarusha team list.` : state.error}</p>
        <div className="mt-6 flex justify-center"><UserButton /></div>
      </div>
    );
  }

  return (
    <div data-testid="admin-dashboard" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#C92A37]">Team admin</p>
          <h1 className="font-display mt-2 text-4xl font-bold tracking-tight">Sarusha dashboard</h1>
        </div>
        <UserButton />
      </div>
      <Tabs defaultValue="quotes" className="mt-8">
        <TabsList>
          <TabsTrigger value="quotes" data-testid="admin-tab-quotes">Quote requests</TabsTrigger>
          <TabsTrigger value="catalog" data-testid="admin-tab-catalog">Products</TabsTrigger>
          <TabsTrigger value="insights" data-testid="admin-tab-insights">Chat insights</TabsTrigger>
        </TabsList>
        <TabsContent value="quotes"><AdminQuotes authed={authed} /></TabsContent>
        <TabsContent value="catalog"><AdminCatalog authed={authed} /></TabsContent>
        <TabsContent value="insights"><AdminInsights authed={authed} /></TabsContent>
      </Tabs>
    </div>
  );
};

export default function Admin() {
  return (
    <>
      <Show when="signed-in"><Dashboard /></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}
