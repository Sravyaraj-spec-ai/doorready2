import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { HIGH_VALUE_THRESHOLD, type PaymentType } from "@/lib/types";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";

const inputClasses =
  "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

const labelClasses = "mb-1.5 block text-sm font-medium text-slate-700";

export function AddDelivery({ onAdded }: { onAdded: () => void }) {
  const [residentName, setResidentName] = useState("");
  const [flatNumber, setFlatNumber] = useState("");
  const [courier, setCourier] = useState("");
  const [trackingId, setTrackingId] = useState("");
  const [description, setDescription] = useState("");
  const [paymentType, setPaymentType] = useState<PaymentType>("Prepaid");
  const [codAmount, setCodAmount] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isHighValue =
    paymentType === "COD" && Number(codAmount) > HIGH_VALUE_THRESHOLD;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!residentName.trim() || !flatNumber.trim() || !courier.trim() || !trackingId.trim()) {
      setError("Please fill in resident, flat number, courier and tracking ID.");
      return;
    }
    if (paymentType === "COD" && (!codAmount || Number(codAmount) <= 0)) {
      setError("Please enter a valid COD amount.");
      return;
    }

    setSaving(true);
    const { error: insertError } = await supabase.from("deliveries").insert({
      resident_name: residentName.trim(),
      flat_number: flatNumber.trim(),
      courier: courier.trim(),
      tracking_id: trackingId.trim(),
      description: description.trim() || null,
      payment_type: paymentType,
      cod_amount: paymentType === "COD" ? Number(codAmount) : 0,
      status: paymentType === "COD" ? "Pending Approval" : "Ready for Collection",
    });
    setSaving(false);

    if (insertError) {
      setError(`Could not save delivery: ${insertError.message}`);
      return;
    }

    setSuccess(
      paymentType === "COD"
        ? "COD delivery saved. It is pending resident approval."
        : "Delivery saved. It is ready for collection."
    );
    setResidentName("");
    setFlatNumber("");
    setCourier("");
    setTrackingId("");
    setDescription("");
    setPaymentType("Prepaid");
    setCodAmount("");
    onAdded();
  }

  return (
    <div className="max-w-2xl">
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
          {success}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="resident" className={labelClasses}>
              Resident Name <span className="text-red-500">*</span>
            </label>
            <input
              id="resident"
              className={inputClasses}
              value={residentName}
              onChange={(e) => setResidentName(e.target.value)}
              placeholder="Sravya"
            />
          </div>
          <div>
            <label htmlFor="flat" className={labelClasses}>
              Flat Number <span className="text-red-500">*</span>
            </label>
            <input
              id="flat"
              className={inputClasses}
              value={flatNumber}
              onChange={(e) => setFlatNumber(e.target.value)}
              placeholder="A-101"
            />
          </div>
          <div>
            <label htmlFor="courier" className={labelClasses}>
              Courier <span className="text-red-500">*</span>
            </label>
            <input
              id="courier"
              className={inputClasses}
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
              placeholder="Amazon"
            />
          </div>
          <div>
            <label htmlFor="tracking" className={labelClasses}>
              Tracking ID <span className="text-red-500">*</span>
            </label>
            <input
              id="tracking"
              className={inputClasses}
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              placeholder="AMZ12345"
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className={labelClasses}>
            Parcel Description
          </label>
          <textarea
            id="description"
            rows={2}
            className={inputClasses}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Small box, electronics"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="payment" className={labelClasses}>
              Payment Type <span className="text-red-500">*</span>
            </label>
            <select
              id="payment"
              className={inputClasses}
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value as PaymentType)}
            >
              <option value="Prepaid">Prepaid</option>
              <option value="COD">COD</option>
            </select>
          </div>
          <div>
            <label htmlFor="amount" className={labelClasses}>
              COD Amount (₹)
              {paymentType === "Prepaid" && (
                <span className="font-normal text-slate-400"> — not applicable</span>
              )}
            </label>
            <input
              id="amount"
              type="number"
              min="0"
              step="1"
              className={`${inputClasses} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400`}
              value={codAmount}
              onChange={(e) => setCodAmount(e.target.value)}
              disabled={paymentType === "Prepaid"}
              placeholder="850"
            />
          </div>
        </div>

        {isHighValue && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            High-value parcel (over ₹{HIGH_VALUE_THRESHOLD.toLocaleString("en-IN")}).
            Requires direct handover to the resident.
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {saving ? "Saving…" : "Save Delivery"}
        </button>
      </form>
    </div>
  );
}
