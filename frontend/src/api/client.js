import { site } from "../content/site.js";

const API_PREFIX = "/api/v1";

// Accept the backend address with or without the API prefix.
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "")
  .replace(/\/+$/, "")
  .replace(new RegExp(`${API_PREFIX}$`), "");

async function send(path, options) {
  try {
    return await fetch(`${apiBaseUrl}${API_PREFIX}${path}`, options);
  } catch {
    const error = new Error(site.states.error);
    error.code = "NETWORK_ERROR";
    throw error;
  }
}

export function makeIdempotencyKey(prefix = "req") {
  return `${prefix}-${crypto.randomUUID()}`;
}

export async function apiRequest(
  path,
  { method = "GET", body, accessToken, headers = {}, responseType = "json" } = {}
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

  const response = await send(path, {
    method,
    headers: requestHeaders,
    body: serializedBody,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const error = new Error(data?.message || site.states.error);
    error.status = response.status;
    error.code = data?.code || "REQUEST_FAILED";
    error.fix = data?.fix || "";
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
