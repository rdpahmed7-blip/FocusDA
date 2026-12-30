import { useState } from "react";
import chartConfig from "../../../../shared/config/chart_types.json";
import { capital } from "../charts/chartText.js";
import { Field } from "../ui/Field.jsx";
import { SegmentedControl } from "../ui/SegmentedControl.jsx";
import { TypeChip } from "../ui/TypeChip.jsx";

const GROUPINGS = chartConfig.grouping.date_granularities.map((value) => ({
  value,
  label: capital(value),
}));

function Attribute({ name, type, selected, onToggle }) {
  const [dragging, setDragging] = useState(false);
  return (
    <li
      draggable
      className={dragging ? "attribute-dragging" : undefined}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", name);
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
    >
      <button type="button" aria-pressed={selected} onClick={() => onToggle(name)}>
        <span className="attribute-name">{name}</span>
        <TypeChip type={type} />
      </button>
    </li>
  );
}

/** W4: columns to click or drag to an axis; `granularity` is set when a chosen one is a date. */
export function AttributePanel({ columns, selected, onToggle, granularity, onGroup }) {
  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  return (
    <>
      <Field
        label="Search"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <p className="helper-text">Click or drag to X or Y.</p>
      <ul className="attribute-list">
        {columns
          .filter(({ name }) => name.toLowerCase().includes(wanted))
          .map(({ name, type }) => (
            <Attribute
              key={name}
              name={name}
              type={type}
              selected={selected.includes(name)}
              onToggle={onToggle}
            />
          ))}
      </ul>
      {granularity ? (
        <div className="date-grouping">
          <p>Group dates by</p>
          <SegmentedControl
            label="Group dates by"
            options={GROUPINGS}
            value={granularity}
            onChange={onGroup}
          />
        </div>
      ) : null}
    </>
  );
}
