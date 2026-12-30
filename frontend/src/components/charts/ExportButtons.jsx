import { Button } from "../ui/Button.jsx";

const FORMATS = [
  ["exportImage", "Export image"],
  ["exportPdf", "Export PDF"],
];

/** Save the chart as a picture or PDF; `run` from useAction keeps an error for the page to show. */
export function ExportButtons({ spec, run }) {
  return FORMATS.map(([name, label]) => (
    <Button
      key={name}
      variant="secondary"
      disabled={!spec}
      onClick={() => run(async () => (await import("./exportChart.js"))[name](spec))}
    >
      {label}
    </Button>
  ));
}
