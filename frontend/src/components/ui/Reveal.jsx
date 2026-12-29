import { Children } from "react";
import { useInView } from "../../hooks/useInView.js";

/** M2: fade children up once when they enter the view, one after another. */
export function Reveal({ as: Tag = "div", itemAs: Item = "div", className = "", children }) {
  const [ref, inView] = useInView();
  return (
    <Tag ref={ref} className={`reveal ${inView ? "in-view" : ""} ${className}`}>
      {Children.toArray(children).map((child, index) => (
        <Item key={child.key} className="reveal-item" style={{ "--order": index }}>
          {child}
        </Item>
      ))}
    </Tag>
  );
}
