const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export function makeIdempotencyKey(prefix = "req") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function apiRequest(
  path,
  { method = "GET", body, accessToken, headers = {}, responseType = "json" } = {}
) {
  const requestHeaders = { ...headers };
  if (accessToken) {
    requestHeaders.Authorization = `Bearer ${accessToken}`;
  }

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  let serializedBody;
  if (body !== undefined) {
    if (isFormData) {
      serializedBody = body;
    } else {
      requestHeaders["Content-Type"] = "application/json";
      serializedBody = JSON.stringify(body);
    }
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers: requestHeaders,
    body: serializedBody,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const error = new Error(data?.message || "Request failed.");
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
