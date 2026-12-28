import { Car } from "lucide-react";

export function UsedCarButton() {
  return (
    <button
      type="button"
      disabled
      className="lead-action cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-600"
    >
      <Car size={16} /> Used car
    </button>
  );
}
