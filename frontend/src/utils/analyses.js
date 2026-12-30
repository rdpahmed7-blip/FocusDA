import { formatRecentDate } from "./format.js";

/** File name of an analysis; one from before names were kept shows its upload time. */
export const analysisName = ({ file_name: name, created_at: created }) =>
  name ?? formatRecentDate(created);
