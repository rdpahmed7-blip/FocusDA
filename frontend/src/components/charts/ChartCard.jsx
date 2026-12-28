import { useRef } from "react";

const PALETTE = ["#182040", "#4A7F78", "#8AD7CA", "#E7B755", "#2E7D5B", "#B3392F"];

function formatValue(val, format = "number", decimals = 2) {
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val ?? "");
  if (format === "percent") return `${num.toFixed(decimals)}%`;
  if (format === "currency") {
    return `Rs. ${num.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`;
  }
  return num.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function downloadSvgAsPng(svgEl, filename) {
  if (!svgEl) return;
  const xml = new XMLSerializer().serializeToString(svgEl);
  const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 520;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const link = document.createElement("a");
      link.download = filename;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

function exportChartAsPdf(svgEl, title) {
  if (!svgEl) return;
  const win = window.open("", "_blank", "width=900,height=650");
  if (!win) return;
  const xml = new XMLSerializer().serializeToString(svgEl);
  win.document.write(
    `<!DOCTYPE html><html><head><title>${title}</title></head>` +
      `<body style="font-family:Inter,sans-serif;padding:24px;">` +
      `<h2>${title}</h2>${xml}` +
      `<script>window.onload=function(){window.print();}</script></body></html>`
  );
  win.document.close();
}

export function ChartCard({ spec, isRecommended = false }) {
  const svgRef = useRef(null);
  if (!spec) return null;

  const title = spec.title || "Chart";
  const series = spec.series || [];
  const options = spec.options || {};
  const fmt = options.format || "number";
  const decimals = Number(options.decimals ?? 2);
  const showLabels = Boolean(options.labels);

  const renderVisual = () => {
    const width = 640;
    const height = 320;
    const padL = 60;
    const padR = 24;
    const padT = 24;
    const padB = 52;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    if (spec.type === "donut" && series[0]) {
      const labels = series[0].labels || [];
      const values = (series[0].values || []).map((v) => Math.max(0, Number(v) || 0));
      const total = values.reduce((a, b) => a + b, 0) || 1;
      const cx = width / 2;
      const cy = height / 2;
      const r = 105;
      let startAngle = -Math.PI / 2;

      return (
        <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label={title}>
          {values.map((val, idx) => {
            const sliceAngle = (val / total) * Math.PI * 2;
            const endAngle = startAngle + sliceAngle;
            const x1 = cx + r * Math.cos(startAngle);
            const y1 = cy + r * Math.sin(startAngle);
            const x2 = cx + r * Math.cos(endAngle);
            const y2 = cy + r * Math.sin(endAngle);
            const largeArc = sliceAngle > Math.PI ? 1 : 0;
            const pathData = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
            startAngle = endAngle;
            return (
              <path
                key={labels[idx] || idx}
                d={pathData}
                fill={PALETTE[idx % PALETTE.length]}
                stroke="#ffffff"
                strokeWidth="2"
              />
            );
          })}
          <circle cx={cx} cy={cy} r={54} fill="#ffffff" />
          <text x={cx} y={cy + 5} textAnchor="middle" fill="#182040" fontSize="13" fontWeight="600">
            {formatValue(total, fmt, decimals)}
          </text>
        </svg>
      );
    }

    if (spec.type === "scatter" && series[0]) {
      const xs = (series[0].x || []).map(Number);
      const ys = (series[0].y || []).map(Number);
      const minX = Math.min(...xs, 0);
      const maxX = Math.max(...xs, 1);
      const minY = Math.min(...ys, 0);
      const maxY = Math.max(...ys, 1);
      const spanX = maxX - minX || 1;
      const spanY = maxY - minY || 1;

      return (
        <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label={title}>
          <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#C9D8D5" />
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#C9D8D5" />
          {xs.slice(0, 500).map((xv, i) => {
            const cx = padL + ((xv - minX) / spanX) * plotW;
            const cy = padT + plotH - ((ys[i] - minY) / spanY) * plotH;
            return <circle key={i} cx={cx} cy={cy} r="3.5" fill="#4A7F78" opacity="0.8" />;
          })}
        </svg>
      );
    }

    if ((spec.type === "line" || spec.type === "area") && series[0]) {
      const xVals = series[0].x || [];
      const yVals = (series[0].y || []).map(Number);
      const minY = Math.min(0, ...yVals);
      const maxY = Math.max(1, ...yVals);
      const spanY = maxY - minY || 1;
      const points = yVals.map((yv, i) => {
        const x = padL + (xVals.length <= 1 ? plotW / 2 : (i / (xVals.length - 1)) * plotW);
        const y = padT + plotH - ((yv - minY) / spanY) * plotH;
        return [x, y];
      });
      const lineStr = points.map(([x, y]) => `${x},${y}`).join(" ");
      const areaStr = `${padL},${padT + plotH} ${lineStr} ${padL + plotW},${padT + plotH}`;

      return (
        <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label={title}>
          <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#C9D8D5" />
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#C9D8D5" />
          {spec.type === "area" ? <polygon points={areaStr} fill="#8AD7CA" opacity="0.45" /> : null}
          <polyline fill="none" stroke="#182040" strokeWidth="2.5" points={lineStr} />
          {points.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3.5" fill="#4A7F78" />
          ))}
        </svg>
      );
    }

    // Default: bar / column / stacked / histogram / waterfall
    const first = series[0] || {};
    const cats = first.x || first.y || first.bins || ["Data"];
    const vals = (first.y || first.x || first.counts || [0]).map((v) => Number(v) || 0);
    const maxVal = Math.max(1, ...vals.map((v) => Math.abs(v)));
    const count = Math.max(1, cats.length);
    const barW = Math.max(8, (plotW / count) * 0.65);

    return (
      <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label={title}>
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#C9D8D5" />
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#C9D8D5" />
        {vals.map((val, idx) => {
          const h = (Math.abs(val) / maxVal) * (plotH - 12);
          const x = padL + (idx + 0.5) * (plotW / count) - barW / 2;
          const y = padT + plotH - h;
          return (
            <g key={String(cats[idx] || idx)}>
              <rect x={x} y={y} width={barW} height={h} rx="3" fill={PALETTE[idx % PALETTE.length]} />
              {showLabels ? (
                <text x={x + barW / 2} y={y - 4} textAnchor="middle" fontSize="10" fill="#1F2430">
                  {formatValue(val, fmt, decimals)}
                </text>
              ) : null}
              <text
                x={x + barW / 2}
                y={padT + plotH + 16}
                textAnchor="middle"
                fontSize="10"
                fill="#1F2430"
              >
                {String(cats[idx] ?? "").slice(0, 10)}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <article className="surface-card chart-card">
      <header className="chart-card-header">
        <div>
          <h2 className="chart-card-title">{title}</h2>
          {isRecommended ? <span className="chip chip-mint">Recommended</span> : null}
        </div>
        <div className="chart-card-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => downloadSvgAsPng(svgRef.current, `${title.toLowerCase().replace(/\s+/g, "-")}.png`)}
          >
            Export PNG
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => exportChartAsPdf(svgRef.current, title)}
          >
            Export PDF
          </button>
        </div>
      </header>

      <div className="chart-canvas-wrap">{renderVisual()}</div>
    </article>
  );
}
