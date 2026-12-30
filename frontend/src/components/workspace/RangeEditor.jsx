import { Banner } from "../ui/Banner.jsx";
import { Button } from "../ui/Button.jsx";
import { Field } from "../ui/Field.jsx";
import { Icon } from "../ui/Icon.jsx";

const EMPTY_RANGE = { min: "", max: "" };
const BOUNDS = [
  ["min", "From"],
  ["max", "To"],
];

/** Optional From and To pairs that group a predicted number. */
export function RangeEditor({ ranges, problem, onChange }) {
  const setBound = (position, bound, value) =>
    onChange(ranges.map((range, index) => (index === position ? { ...range, [bound]: value } : range)));

  return (
    <>
      <h2>Value ranges (optional)</h2>
      {ranges.map((range, index) => (
        <div key={index} className="range-row content-enter">
          {BOUNDS.map(([bound, label]) => (
            <Field
              key={bound}
              label={label}
              type="number"
              step="any"
              value={range[bound]}
              marked={problem?.ranges.includes(range)}
              onChange={(event) => setBound(index, bound, event.target.value)}
            />
          ))}
          <button
            type="button"
            className="icon-button"
            aria-label={`Remove range ${index + 1}`}
            onClick={() => onChange(ranges.filter((_, position) => position !== index))}
          >
            <Icon name="close" />
          </button>
        </div>
      ))}
      {problem ? <Banner tone="error">{problem.message}</Banner> : null}
      <Button variant="secondary" onClick={() => onChange([...ranges, EMPTY_RANGE])}>
        <Icon name="plus" />
        Add range
      </Button>
    </>
  );
}
