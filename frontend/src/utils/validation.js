import { messages, plansConfig, site } from "../content/site.js";
import { fillText, formatNumber } from "./format.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;

export const MIN_PASSWORD = plansConfig.limits.user_password_min_length;

const RULES = {
  email: (value) => EMAIL_PATTERN.test(value.trim()),
  phone: (value) => PHONE_PATTERN.test(value.trim()),
  password: (value) => value.length >= MIN_PASSWORD,
};

/** Return the message for an invalid account field, or an empty string. */
export function accountFieldError(name, value) {
  const isValid = RULES[name] ?? ((text) => text.trim() !== "");
  return isValid(value) ? "" : site.signup.errors[name];
}

/** Return the message and fix for a file the server would refuse, or null. */
export function uploadFileError(file) {
  const { WRONG_FORMAT, FILE_TOO_LARGE } = messages.file_errors;
  if (!/\.(csv|xlsx)$/i.test(file.name)) return WRONG_FORMAT;
  const megabytes = file.size / 1024 ** 2;
  const limit = plansConfig.limits.max_upload_mb;
  if (megabytes <= limit) return null;
  return {
    ...FILE_TOO_LARGE,
    message: fillText(FILE_TOO_LARGE.message, {
      size_mb: formatNumber(megabytes, 1),
      limit_mb: limit,
    }),
  };
}

const bounds = ({ min, max }) => [
  min === "" ? -Infinity : Number(min),
  max === "" ? Infinity : Number(max),
];

/** Return the message for value ranges that cannot be used, or an empty string. */
export function rangesError(ranges) {
  const sorted = ranges.map(bounds).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.some(([from, to]) => from > to)) return "From must not be higher than To.";
  const overlaps = sorted.some(([from], index) => index > 0 && sorted[index - 1][1] > from);
  return overlaps ? messages.ui.ranges_overlap : "";
}
