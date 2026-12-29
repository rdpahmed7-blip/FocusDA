import { jsPDF } from "jspdf";
import Plotly from "plotly.js-cartesian-dist-min";
import tokens from "../../../../shared/design/tokens.json";
import { buildFigure } from "./chartFigure.js";

const SIZE = { width: 1200, height: 700 };
const TITLE_SPACE = 80;

function withTitle(spec) {
  const { data, layout } = buildFigure(spec);
  const { h2, fontFamily } = tokens.typography;
  return {
    data,
    layout: {
      ...layout,
      margin: { ...layout.margin, t: TITLE_SPACE },
      title: {
        text: spec.title,
        x: 0.04,
        font: { family: fontFamily, size: parseInt(h2.size, 10), color: tokens.colors.navy },
      },
    },
  };
}

function fileName(spec) {
  return spec.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export async function exportImage(spec) {
  await Plotly.downloadImage(withTitle(spec), {
    ...SIZE,
    format: "png",
    scale: 2,
    filename: fileName(spec),
  });
}

export async function exportPdf(spec) {
  const image = await Plotly.toImage(withTitle(spec), { ...SIZE, format: "png", scale: 2 });
  const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [SIZE.width, SIZE.height] });
  pdf.addImage(image, "PNG", 0, 0, SIZE.width, SIZE.height);
  pdf.save(`${fileName(spec)}.pdf`);
}
