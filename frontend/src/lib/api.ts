const isServerProdOrVercel =
  typeof window === "undefined" &&
  (process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL));

const API_BASE_URL =
  typeof window !== "undefined"
    ? "" // in browser, use Next.js rewrite /api/v1 -> backend
    : (
        process.env.INTERNAL_API_URL ||
        process.env.NEXT_PUBLIC_API_URL ||
        (isServerProdOrVercel ? "" : "http://127.0.0.1:4000")
      ).replace(/\/+$/, "");

interface RequestOptions extends RequestInit {
  token?: string | null;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// The access token is intentionally short-lived (15 min). Without this, any
// 401 from an expired token surfaced immediately to the caller, and most
// pages reacted by bouncing straight to /login — forcing a fresh sign-in
// every ~15 min of active use even though the HttpOnly refresh cookie is
// valid for 30 days. We now transparently refresh once and retry instead.
// Endpoints that must never trigger a refresh attempt (the refresh call
// itself, and the credential endpoints where a 401 is an expected "wrong
// password"/"not logged in" outcome, not an expired-token signal).
const NO_REFRESH_ENDPOINTS = ["/api/v1/auth/refresh", "/api/v1/auth/telegram", "/api/v1/auth/login", "/api/v1/auth/register"];

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });
        if (!res.ok) return null;
        const json = await res.json().catch(() => null);
        const newToken = json?.data?.accessToken;
        if (!newToken) return null;
        if (typeof window !== "undefined") {
          localStorage.setItem("lekalo_token", newToken);
        }
        return newToken;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function performRequest(
  normalizedEndpoint: string,
  authToken: string | null | undefined,
  rest: RequestInit,
  headers: Record<string, string>
): Promise<{ response: Response; json: any }> {
  const url = `${API_BASE_URL}${normalizedEndpoint}`;

  const requestHeaders: Record<string, string> = {
    ...(rest.body ? { "Content-Type": "application/json" } : {}),
    ...headers,
  };

  if (authToken) {
    requestHeaders["Authorization"] = `Bearer ${authToken}`;
  }

  const response = await fetch(url, {
    credentials: "include",
    ...rest,
    headers: requestHeaders,
  });

  const text = await response.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (err) {
    throw new ApiError(
      `Некорректный ответ сервера (${response.status})`,
      response.status
    );
  }

  return { response, json };
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { token, headers = {}, ...rest } = options;

  let authToken = token;
  if (!authToken && typeof window !== "undefined") {
    authToken = localStorage.getItem("lekalo_token");
  }

  const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

  let { response, json } = await performRequest(
    normalizedEndpoint,
    authToken,
    rest,
    headers as Record<string, string>
  );

  // Only ever attempt the silent refresh when THIS request already carried a
  // token (i.e. the caller believed it was authenticated and the token merely
  // expired). A request made with no token at all is a genuine guest/anonymous
  // call — refreshing it via whatever HttpOnly cookie happens to be sitting in
  // the browser would silently log the visitor in as a stale, unrelated
  // account (e.g. an admin session from earlier on the same device) and swap
  // out their guest cart for that account's cart without any explicit login.
  if (
    response.status === 401 &&
    typeof window !== "undefined" &&
    Boolean(authToken) &&
    !NO_REFRESH_ENDPOINTS.some((p) => normalizedEndpoint.startsWith(p))
  ) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      ({ response, json } = await performRequest(
        normalizedEndpoint,
        newToken,
        rest,
        headers as Record<string, string>
      ));
    }
  }

  if (!response.ok) {
    const errorMsg =
      json?.error?.message ||
      json?.message ||
      `Ошибка запроса (${response.status})`;
    const errorCode = json?.error?.code || json?.statusCode || "UNKNOWN_ERROR";
    const errorDetails = json?.error?.details || json?.details;
    throw new ApiError(errorMsg, response.status, errorCode, errorDetails);
  }

  return json;
}

// API methods
export const api = {
  get: <T = any>(endpoint: string, options?: RequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "GET" }),

  post: <T = any>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(endpoint, {
      ...options,
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: <T = any>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(endpoint, {
      ...options,
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
    }),

  patch: <T = any>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: <T = any>(endpoint: string, options?: RequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "DELETE" }),
};
