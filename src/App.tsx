import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Delivery } from "@/lib/types";
import { Dashboard } from "@/components/Dashboard";
import { AddDelivery } from "@/components/AddDelivery";
import { DeliveryManagement } from "@/components/DeliveryManagement";
import { DoorOpen, LayoutDashboard, PlusCircle, PackageSearch } from "lucide-react";

type Tab = "dashboard" | "add" | "manage";

const tabs: { id: Tab; label: string; Icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "add", label: "Add Delivery", Icon: PlusCircle },
  { id: "manage", label: "Delivery Management", Icon: PackageSearch },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase
      .from("deliveries")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      setLoadError(`Could not load deliveries: ${error.message}`);
    } else {
      setLoadError(null);
      setDeliveries(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    // Poll every 10s so parcels created via MCP appear without a manual reload.
    const interval = setInterval(refresh, 10000);
    return () => clearInterval(interval);
  }, [refresh]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600">
              <DoorOpen className="h-5 w-5 text-white" aria-hidden />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">DoorReady</h1>
              <p className="text-xs text-slate-500">Every delivery. Accounted for.</p>
            </div>
          </div>
          <nav className="flex gap-1">
            {tabs.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  tab === id
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {loadError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
          </div>
        )}
        {loading ? (
          <p className="py-16 text-center text-sm text-slate-500">
            Loading deliveries…
          </p>
        ) : (
          <>
            {tab === "dashboard" && <Dashboard deliveries={deliveries} />}
            {tab === "add" && <AddDelivery onAdded={refresh} />}
            {tab === "manage" && (
              <DeliveryManagement deliveries={deliveries} refresh={refresh} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
