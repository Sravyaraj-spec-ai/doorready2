export type PaymentType = "Prepaid" | "COD";

export type DeliveryStatus =
  | "Pending Approval"
  | "Ready for Collection"
  | "Rejected"
  | "Collected";

export interface Delivery {
  id: string;
  resident_name: string;
  flat_number: string;
  courier: string;
  tracking_id: string;
  description: string | null;
  payment_type: PaymentType;
  cod_amount: number;
  status: DeliveryStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
  collected_at: string | null;
}

export const HIGH_VALUE_THRESHOLD = 5000;

export const STATUS_STYLES: Record<DeliveryStatus, string> = {
  "Pending Approval": "bg-amber-100 text-amber-800",
  "Ready for Collection": "bg-blue-100 text-blue-800",
  Rejected: "bg-red-100 text-red-700",
  Collected: "bg-green-100 text-green-800",
};
