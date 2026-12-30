import { Icon } from "../ui/Icon.jsx";

export function UserStatus({ status }) {
  const suspended = status === "suspended";
  return (
    <span className={`chip chip-${suspended ? "error" : "mint"}`}>
      <Icon name={suspended ? "alert" : "check"} size={16} />
      {suspended ? "Suspended" : "Active"}
    </span>
  );
}
