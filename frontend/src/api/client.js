const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export async function apiRequest(path, { method = "GET", body, accessToken, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  if (accessToken) {
    requestHeaders.Authorization = `Bearer ${accessToken}`;
  }
  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.message || "Request failed.");
    error.status = response.status;
    error.code = data?.code || "REQUEST_FAILED";
    error.fix = data?.fix || "";
    throw error;
  }
  return data;
}
