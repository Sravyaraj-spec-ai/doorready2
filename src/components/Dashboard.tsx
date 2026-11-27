import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Delivery } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import {
  PackageCheck,
  Clock3,
  Boxes,
  Handshake,
  AlertTriangle,
} from "lucide-react";

function StatCard({
  label,
  value,
  Icon,
}: {
  label: string;
  value: number | string;
  Icon: typeof PackageCheck;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <Icon className="h-5 w-5 text-blue-600" aria-hidden />
      </div>
      <p className="mt-2 text-3xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function formatAmount(amount: number, paymentType: string) {
  if (paymentType !== "COD") return "—";
  return `₹${amount.toLocaleString("en-IN")}`;
}

function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Dashboard({ deliveries }: { deliveries: Delivery[] }) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(t);
    }
  }, [error]);

  const today = new Date().toDateString();
  const deliveriesToday = deliveries.filter(
    (d) => new Date(d.created_at).toDateString() === today
  ).length;
  const pendingCod = deliveries.filter(
    (d) => d.status === "Pending Approval"
  ).length;
  const readyForCollection = deliveries.filter(
    (d) => d.status === "Ready for Collection"
  ).length;
  const collected = deliveries.filter((d) => d.status === "Collected").length;

  const recent = [...deliveries]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .slice(0, 10);

  return (
    <div>
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Deliveries Today"
          value={deliveriesToday}
          Icon={PackageCheck}
        />
        <StatCard
          label="Pending COD Approval"
          value={pendingCod}
          Icon={Clock3}
        />
        <StatCard
          label="Ready for Collection"
          value={readyForCollection}
          Icon={Boxes}
        />
        <StatCard label="Collected" value={collected} Icon={Handshake} />
      </div>

      <div className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Recent Deliveries
          </h2>
        </div>
        <div className="overflow-x-auto">
          {recent.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              No deliveries yet. Add one below or via MCP.
            </p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Tracking ID</th>
                  <th className="px-5 py-3">Resident</th>
                  <th className="px-5 py-3">Flat Number</th>
                  <th className="px-5 py-3">Courier</th>
                  <th className="px-5 py-3">Payment Type</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900">
                      {d.tracking_id}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                      {d.resident_name}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                      {d.flat_number}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                      {d.courier}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                      {d.payment_type}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                      {formatAmount(d.cod_amount, d.payment_type)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <StatusBadge status={d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
