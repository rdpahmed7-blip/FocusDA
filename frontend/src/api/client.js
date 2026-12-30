import { messages, site } from "../content/site.js";

const API_PREFIX = "/api/v1";

// Accept the backend address with or without the API prefix.
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "")
  .replace(/\/+$/, "")
  .replace(new RegExp(`${API_PREFIX}$`), "");

/** Error that has its own full page; `code` names the page in the message catalogue. */
export function pageError(code) {
  const { title, text } = messages.error_pages[code];
  return Object.assign(new Error(title), { code, fix: text });
}

export const connectionError = () =>
  pageError(navigator.onLine ? "SERVER_UNREACHABLE" : "OFFLINE");

/** True when no answer arrived, so the server may or may not have done the work. */
export const isConnectionError = ({ code }) => code === "SERVER_UNREACHABLE" || code === "OFFLINE";

/** Fetch cannot report how much of a file was sent, so uploads that show it use this. */
function sendWithProgress(url, { method, headers, body, signal }, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    Object.entries(headers).forEach(([name, value]) => xhr.setRequestHeader(name, value));
    xhr.upload.onprogress = ({ loaded, total }) => onProgress(loaded / total);
    xhr.onload = () => resolve(new Response(xhr.response, { status: xhr.status }));
    xhr.onerror = reject;
    xhr.onabort = reject;
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(body);
  });
}

async function send(path, options, onProgress) {
  const url = `${apiBaseUrl}${API_PREFIX}${path}`;
  try {
    return await (onProgress ? sendWithProgress(url, options, onProgress) : fetch(url, options));
  } catch {
    if (options.signal?.aborted) throw Object.assign(new Error(), { code: "ABORTED" });
    throw connectionError();
  }
}

function serverError(status, data) {
  if (status === 503) return pageError("MAINTENANCE");
  if (status >= 500) return pageError("SERVER_FAULT");
  if (data?.code === "RATE_LIMITED") return new Error(messages.ui.too_many_attempts);
  return Object.assign(new Error(data?.message || site.states.error), { fix: data?.fix || "" });
}

export function makeIdempotencyKey(prefix = "req") {
  return `${prefix}-${crypto.randomUUID()}`;
}

export async function apiRequest(
  path,
  { method = "GET", body, accessToken, headers = {}, responseType = "json", signal, onProgress } = {}
) {
  const requestHeaders = { ...headers };
  if (accessToken) {
    requestHeaders.Authorization = `Bearer ${accessToken}`;
  }

  const isFormData = body instanceof FormData;
  let serializedBody;
  if (body !== undefined) {
    if (isFormData) {
      serializedBody = body;
    } else {
      requestHeaders["Content-Type"] = "application/json";
      serializedBody = JSON.stringify(body);
    }
  }

  const response = await send(
    path,
    { method, headers: requestHeaders, body: serializedBody, signal },
    onProgress
  );

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const error = serverError(response.status, data);
    error.status = response.status;
    error.code ??= data?.code || "REQUEST_FAILED";
    error.resetsAt = data?.resets_at || null;
    error.nextAvailableAt = data?.next_available_at || null;
    error.formulaError = data?.formula_error || null;
    error.position = data?.position ?? null;
    throw error;
  }

  if (responseType === "text") {
    return response.text();
  }
  return response.json().catch(() => null);
}
