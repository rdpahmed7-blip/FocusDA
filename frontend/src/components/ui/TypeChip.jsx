const TYPES = {
  number: { label: "Number", tone: "grey" },
  category: { label: "Category", tone: "mint" },
  date: { label: "Date", tone: "gold" },
  free_text: { label: "Not used", tone: "grey" },
};

export function TypeChip({ type }) {
  const { label, tone } = TYPES[type];
  return <span className={`chip chip-${tone}`}>{label}</span>;
}
