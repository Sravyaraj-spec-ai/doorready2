import { Fragment, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { HIGH_VALUE_THRESHOLD, type Delivery } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Search,
  ThumbsUp,
  ThumbsDown,
  PackageCheck,
  X,
  History,
} from "lucide-react";

const inputClasses =
  "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function EditForm({
  delivery,
  onDone,
  onError,
}: {
  delivery: Delivery;
  onDone: () => void;
  onError: (msg: string) => void;
}) {
  const [residentName, setResidentName] = useState(delivery.resident_name);
  const [flatNumber, setFlatNumber] = useState(delivery.flat_number);
  const [courier, setCourier] = useState(delivery.courier);
  const [trackingId, setTrackingId] = useState(delivery.tracking_id);
  const [description, setDescription] = useState(delivery.description ?? "");
  const [codAmount, setCodAmount] = useState(String(delivery.cod_amount));
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!residentName.trim() || !flatNumber.trim() || !courier.trim() || !trackingId.trim()) {
      onError("Resident, flat number, courier and tracking ID cannot be empty.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("deliveries")
      .update({
        resident_name: residentName.trim(),
        flat_number: flatNumber.trim(),
        courier: courier.trim(),
        tracking_id: trackingId.trim(),
        description: description.trim() || null,
        cod_amount: Number(codAmount) || 0,
        updated_at: new Date().toISOString(),
      })
      .eq("id", delivery.id);
    setSaving(false);
    if (error) {
      onError(`Could not save changes: ${error.message}`);
      return;
    }
    onDone();
  }

  return (
    <tr>
      <td colSpan={7} className="bg-blue-50/50 px-5 py-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            aria-label="Resident name"
            className={inputClasses}
            value={residentName}
            onChange={(e) => setResidentName(e.target.value)}
            placeholder="Resident name"
          />
          <input
            aria-label="Flat number"
            className={inputClasses}
            value={flatNumber}
            onChange={(e) => setFlatNumber(e.target.value)}
            placeholder="Flat number"
          />
          <input
            aria-label="Courier"
            className={inputClasses}
            value={courier}
            onChange={(e) => setCourier(e.target.value)}
            placeholder="Courier"
          />
          <input
            aria-label="Tracking ID"
            className={inputClasses}
            value={trackingId}
            onChange={(e) => setTrackingId(e.target.value)}
            placeholder="Tracking ID"
          />
          <input
            aria-label="Parcel description"
            className={inputClasses}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Parcel description"
          />
          {delivery.payment_type === "COD" && (
            <input
              aria-label="COD amount"
              type="number"
              min="0"
              className={inputClasses}
              value={codAmount}
              onChange={(e) => setCodAmount(e.target.value)}
              placeholder="COD amount"
            />
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            onClick={save}
            disabled={saving}
            className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save Changes"}
          </button>
          <button
            onClick={onDone}
            className="rounded-md border border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
        </div>
      </td>
    </tr>
  );
}

function HistoryRow({ delivery }: { delivery: Delivery }) {
  return (
    <tr>
      <td colSpan={7} className="bg-slate-50 px-5 py-4">
        <div className="text-sm text-slate-700">
          <p className="mb-2 font-medium text-slate-900">Delivery History</p>
          <ul className="space-y-1">
            <li>Registered: {formatDateTime(delivery.created_at)}</li>
            {delivery.description && (
              <li>Description: {delivery.description}</li>
            )}
            {delivery.notes && <li>Notes: {delivery.notes}</li>}
            <li>Last updated: {formatDateTime(delivery.updated_at)}</li>
            {delivery.approved_at && (
              <li>COD approved: {formatDateTime(delivery.approved_at)}</li>
            )}
            {delivery.collected_at && (
              <li>Collected: {formatDateTime(delivery.collected_at)}</li>
            )}
          </ul>
        </div>
      </td>
    </tr>
  );
}

export function DeliveryManagement({
  deliveries,
  refresh,
}: {
  deliveries: Delivery[];
  refresh: () => void;
}) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? deliveries.filter(
          (d) =>
            d.flat_number.toLowerCase().includes(q) ||
            d.tracking_id.toLowerCase().includes(q)
        )
      : deliveries;
    return [...list].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [deliveries, query]);

  function flash(msg: string) {
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 5000);
  }

  async function update(
    delivery: Delivery,
    patch: Partial<Delivery>,
    message: string
  ) {
    setBusyId(delivery.id);
    setError(null);
    const { error: updateError } = await supabase
      .from("deliveries")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", delivery.id);
    setBusyId(null);
    if (updateError) {
      setError(`Could not update delivery: ${updateError.message}`);
      return;
    }
    flash(message);
    refresh();
  }

  function approveCod(delivery: Delivery) {
    update(
      delivery,
      {
        status: "Ready for Collection",
        approved_at: new Date().toISOString(),
        notes: "COD approved by resident",
      },
      `COD of ₹${delivery.cod_amount.toLocaleString("en-IN")} approved for ${delivery.flat_number}.`
    );
  }

  function rejectCod(delivery: Delivery) {
    update(
      delivery,
      { status: "Rejected", notes: "COD rejected by resident" },
      `COD for ${delivery.flat_number} rejected.`
    );
  }

  function markCollected(delivery: Delivery) {
    if (delivery.status !== "Ready for Collection") {
      setError(
        "Only parcels that are Ready for Collection can be marked collected. COD parcels must be approved first."
      );
      return;
    }
    update(
      delivery,
      { status: "Collected", collected_at: new Date().toISOString() },
      `Parcel ${delivery.tracking_id} marked as collected.`
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
          {success}
        </div>
      )}

      <div className="relative max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <input
          className={`${inputClasses} pl-9`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by flat number or tracking ID"
        />
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          {filtered.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              {deliveries.length === 0
                ? "No deliveries yet."
                : "No deliveries match your search."}
            </p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Tracking ID</th>
                  <th className="px-5 py-3">Resident</th>
                  <th className="px-5 py-3">Flat</th>
                  <th className="px-5 py-3">Courier</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((d) => (
                  <Fragment key={d.id}>
                    <tr className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900">
                        {d.tracking_id}
                        {d.cod_amount > HIGH_VALUE_THRESHOLD &&
                          d.payment_type === "COD" && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
                              High value
                            </span>
                          )}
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
                        {d.payment_type === "COD"
                          ? `COD ₹${d.cod_amount.toLocaleString("en-IN")}`
                          : "Prepaid"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <StatusBadge status={d.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {d.payment_type === "COD" &&
                            d.status === "Pending Approval" && (
                              <>
                                <button
                                  onClick={() => approveCod(d)}
                                  disabled={busyId === d.id}
                                  title="Approve COD"
                                  className="flex items-center gap-1 rounded-md bg-green-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
                                >
                                  <ThumbsUp className="h-3.5 w-3.5" aria-hidden />
                                  Approve
                                </button>
                                <button
                                  onClick={() => rejectCod(d)}
                                  disabled={busyId === d.id}
                                  title="Reject COD"
                                  className="flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                                >
                                  <ThumbsDown className="h-3.5 w-3.5" aria-hidden />
                                  Reject
                                </button>
                              </>
                            )}
                          {d.status === "Ready for Collection" && (
                            <button
                              onClick={() => markCollected(d)}
                              disabled={busyId === d.id}
                              title="Mark as collected"
                              className="flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                              <PackageCheck className="h-3.5 w-3.5" aria-hidden />
                              Collected
                            </button>
                          )}
                          {editingId === d.id ? (
                            <button
                              onClick={() => setEditingId(null)}
                              title="Close editor"
                              className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingId(d.id);
                                setHistoryId(null);
                              }}
                              disabled={busyId === d.id || d.status === "Collected"}
                              title={
                                d.status === "Collected"
                                  ? "Collected parcels cannot be edited"
                                  : "Edit details"
                              }
                              className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setHistoryId(historyId === d.id ? null : d.id);
                              setEditingId(null);
                            }}
                            title="View delivery history"
                            className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <History className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {editingId === d.id && (
                      <EditForm
                        delivery={d}
                        onDone={() => setEditingId(null)}
                        onError={(msg) => {
                          setError(msg);
                          setEditingId(null);
                        }}
                      />
                    )}
                    {historyId === d.id && <HistoryRow delivery={d} />}
                  </Fragment>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
