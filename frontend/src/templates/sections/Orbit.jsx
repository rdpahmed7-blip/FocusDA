import { Icon } from "../../components/ui/Icon.jsx";

/** Cards moving around the `children` in the centre; they wait while the mouse is over them. */
export function OrbitStage({ items, children }) {
  return (
    <div className="orbit-stage">
      <div className="orbit-hub">{children}</div>
      <ul>
        {items.map((item, index) => (
          <li
            key={item.label}
            style={{ "--angle": `${(index + 0.5) / items.length}turn`, "--order": index }}
          >
            <span className="orbit-point">
              <Icon name={item.icon} />
              {item.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
