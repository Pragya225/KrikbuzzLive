// All REST calls go through here.
const TOKEN_KEY = "krikbuzz_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) =>
  token
    ? localStorage.setItem(TOKEN_KEY, token)
    : localStorage.removeItem(TOKEN_KEY);

export async function api(path, { method = "GET", body } = {}) {
  const token = getToken();

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // an expired token on a protected call logs the user out
    if (response.status === 401 && token && !path.startsWith("/auth")) {
      window.dispatchEvent(new Event("auth:expired"));
    }
    const error = new Error(data.error || "Something went wrong");
    error.status = response.status;
    throw error;
  }
  return data;
}
