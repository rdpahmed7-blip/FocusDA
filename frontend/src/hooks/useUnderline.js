import { useEffect, useRef, useState } from "react";

/** Position of the line under the active tab; `selector` finds that tab inside the list. */
export function useUnderline(selector, activeId) {
  const listRef = useRef(null);
  const [style, setStyle] = useState({ left: 0, width: 0 });

  useEffect(() => {
    const list = listRef.current;
    const place = () => {
      const tab = list.querySelector(selector);
      setStyle({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    place();
    // A label such as "Pending (3)" changes its width without changing the active tab.
    const observer = new ResizeObserver(place);
    observer.observe(list);
    [...list.children].forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [selector, activeId]);

  return [listRef, style];
}
