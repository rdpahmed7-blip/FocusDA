import { TypeChip } from "../ui/TypeChip.jsx";

export function AttributeList({ columns, selected, onToggle }) {
  return (
    <ul className="attribute-list">
      {columns.map(({ name, type }) => (
        <li key={name}>
          <button
            type="button"
            aria-pressed={selected.includes(name)}
            onClick={() => onToggle(name)}
          >
            <span className="attribute-name">{name}</span>
            <TypeChip type={type} />
          </button>
        </li>
      ))}
    </ul>
  );
}
