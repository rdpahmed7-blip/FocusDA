import { plansConfig } from "../../content/site.js";

export function PlanChip({ plan }) {
  return (
    <span className={`chip chip-${plan === "premium" ? "gold" : "grey"}`}>
      {plansConfig.plans[plan].name}
    </span>
  );
}
