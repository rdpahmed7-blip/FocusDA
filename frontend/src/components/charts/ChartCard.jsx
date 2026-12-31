import { useState } from "react";
import { Button } from "../ui/Button.jsx";
import { Dialog } from "../ui/Dialog.jsx";
import { ChartData } from "./ChartData.jsx";
import { ExportButtons } from "./ExportButtons.jsx";
import { ZoomablePlot } from "./ZoomablePlot.jsx";

/**
 * W5: one chart with its title, export buttons, text summary and data table. A `plain` card
 * leaves the export and the data to the page; `children` stand beside the title.
 */
export function ChartCard({ spec, badge, plain = false, children }) {
  const [fullScreen, setFullScreen] = useState(false);

  return (
    <section className="card chart-card">
      <ZoomablePlot spec={spec}>
        <h2>{spec.title}</h2>
        {badge}
        {plain ? null : (
          <div className="chart-exports">
            <ExportButtons spec={spec} />
          </div>
        )}
        {children}
      </ZoomablePlot>
      <Button variant="secondary" className="full-screen-button" onClick={() => setFullScreen(true)}>
        View full screen
      </Button>
      {plain ? null : <ChartData spec={spec} />}
      {fullScreen ? (
        <Dialog title={spec.title} full onClose={() => setFullScreen(false)}>
          <ZoomablePlot spec={spec} />
        </Dialog>
      ) : null}
    </section>
  );
}
