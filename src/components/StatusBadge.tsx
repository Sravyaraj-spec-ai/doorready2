import { STATUS_STYLES, type DeliveryStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: DeliveryStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}
