export type CustomFetchOptions = RequestInit & {
  responseType?: "json" | "text" | "blob" | "auto";
};

export type ErrorType<T = unknown> = ApiError<T>;

export type BodyType<T> = T;

export type AuthTokenGetter = () => Promise<string | null> | string | null;

const NO_BODY_STATUS = new Set([204, 205, 304]);
const DEFAULT_JSON_ACCEPT = "application/json, application/problem+json";

type ViteImportMeta = ImportMeta & { env?: Record<string, string | undefined> };

const viteEnv = (import.meta as ViteImportMeta).env;
const MOCK_API_ENABLED = viteEnv?.VITE_USE_MOCK_API === "true";

type MockRaffle = {
  id: string;
  title: string;
  ticketPrice: number;
  totalTickets: number;
  ticketsSold: number;
  status: string;
  winnerTicketNumber?: string | null;
  winnerName?: string | null;
  [key: string]: unknown;
};

type MockOrder = {
  id: string;
  raffleId: string;
  raffleTitle?: string | null;
  userInfo: { name: string; phone: string; cedula: string };
  ticketNumbers: string[];
  totalAmount: number;
  paymentScreenshotUrl?: string | null;
  status: string;
  rejectionReason?: string | null;
  createdAt: string;
};

type MockState = {
  settings: Record<string, unknown> | null;
  raffles: MockRaffle[] | null;
  orders: MockOrder[] | null;
};

const mockState: MockState = { settings: null, raffles: null, orders: null };

async function loadMockJson<T>(file: string): Promise<T> {
  const response = await fetch(`${viteEnv?.BASE_URL ?? "/"}mock/${file}`);
  if (!response.ok) {
    throw new Error(`Unable to load mock data file: ${file}`);
  }
  return response.json() as Promise<T>;
}

async function ensureMockState(): Promise<Required<MockState>> {
  mockState.settings ??= await loadMockJson<Record<string, unknown>>("settings.json");
  mockState.raffles ??= await loadMockJson<MockRaffle[]>("raffles.json");
  mockState.orders ??= await loadMockJson<MockOrder[]>("orders.json");
  return mockState as Required<MockState>;
}

function jsonResponse<T>(data: T): T {
  return structuredClone(data);
}

function parseRequestBody(options: CustomFetchOptions): Record<string, unknown> {
  if (typeof options.body !== "string") return {};
  try {
    return JSON.parse(options.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function ticketNumber(index: number): string {
  return String(index).padStart(3, "0");
}

async function mockFetch<T>(input: RequestInfo | URL, options: CustomFetchOptions): Promise<T> {
  await ensureMockState();
  const settings = mockState.settings!;
  let raffles = mockState.raffles!;
  const orders = mockState.orders!;
  const requestUrl = resolveUrl(input);
  const url = new URL(requestUrl, window.location.origin);
  const path = url.pathname.replace(/^\/api/, "");
  const method = resolveMethod(input, options.method);
  const body = parseRequestBody(options);

  if (path === "/health") return jsonResponse({ status: "ok" }) as T;
  if (path === "/settings") {
    if (method === "PUT" || method === "PATCH") mockState.settings = { ...settings, ...body, updatedAt: new Date().toISOString() };
    return jsonResponse(mockState.settings) as T;
  }

  if (path === "/raffles" && method === "GET") {
    const status = url.searchParams.get("status");
    const filteredRaffles = status ? raffles.filter((raffle) => raffle.status === status) : raffles;
    return jsonResponse(filteredRaffles) as T;
  }

  if (path === "/raffles" && method === "POST") {
    const now = new Date().toISOString();
    const raffle = { id: `demo-${Date.now()}`, title: String(body.title ?? "Rifa demo"), ticketPrice: Number(body.ticketPrice ?? 1000), totalTickets: Number(body.totalTickets ?? 100), status: String(body.status ?? "draft"), ticketsSold: 0, winnerTicketNumber: null, winnerName: null, createdAt: now, updatedAt: now, ...body } as unknown as MockRaffle;
    raffles.unshift(raffle);
    return jsonResponse(raffle) as T;
  }

  const raffleMatch = path.match(/^\/raffles\/([^/]+)(?:\/(tickets|lock|draw))?$/);
  if (raffleMatch) {
    const raffle = raffles.find((item) => item.id === raffleMatch[1]);
    if (!raffle) throw new Error("Mock raffle not found");
    if (raffleMatch[2] === "tickets") {
      const sold = new Set(Array.from({ length: raffle.ticketsSold }, (_, index) => ticketNumber(index + 1)));
      return jsonResponse({ tickets: Array.from({ length: raffle.totalTickets }, (_, index) => { const number = ticketNumber(index + 1); return { ticketNumber: number, status: sold.has(number) ? "sold" : "available" }; }), total: raffle.totalTickets, page: 1, pageSize: raffle.totalTickets }) as T;
    }
    if (raffleMatch[2] === "lock") return jsonResponse({ lockToken: `mock-lock-${Date.now()}`, expiresAt: new Date(Date.now() + 900000).toISOString(), ticketNumbers: body.ticketNumbers ?? [] }) as T;
    if (raffleMatch[2] === "draw") {
      raffle.winnerTicketNumber = ticketNumber(7);
      raffle.winnerName = "Ganador Demo";
      raffle.status = "completed";
      return jsonResponse({ winnerTicketNumber: raffle.winnerTicketNumber, winnerName: raffle.winnerName, raffle }) as T;
    }
    if (method === "PATCH" || method === "PUT") Object.assign(raffle, body, { updatedAt: new Date().toISOString() });
    if (method === "DELETE") { mockState.raffles = raffles.filter((item) => item.id !== raffle.id); }
    return jsonResponse(method === "DELETE" ? null : raffle) as T;
  }

  if (path === "/orders" && method === "GET") return jsonResponse(orders) as T;
  if (path === "/orders" && method === "POST") {
    const raffle = raffles.find((item) => item.id === body.raffleId);
    const ticketNumbers = Array.isArray(body.ticketNumbers) ? body.ticketNumbers as string[] : [];
    const order = { id: `ORD-${Date.now()}`, raffleId: String(body.raffleId), raffleTitle: raffle?.title, userInfo: body.userInfo as MockOrder["userInfo"], ticketNumbers, totalAmount: ticketNumbers.length * (raffle?.ticketPrice ?? 0), paymentScreenshotUrl: String(body.paymentScreenshotUrl ?? ""), status: "pending", rejectionReason: null, createdAt: new Date().toISOString() };
    orders.unshift(order);
    if (raffle) raffle.ticketsSold += ticketNumbers.length;
    return jsonResponse(order) as T;
  }
  if (path === "/orders/lookup") return jsonResponse(orders) as T;

  const orderActionMatch = path.match(/^\/orders\/([^/]+)(?:\/(approve|reject))?$/);
  if (orderActionMatch) {
    const order = orders.find((item) => item.id === orderActionMatch[1]);
    if (!order) throw new Error("Mock order not found");
    if (orderActionMatch[2] === "approve") order.status = "approved";
    if (orderActionMatch[2] === "reject") { order.status = "rejected"; order.rejectionReason = String(body.reason ?? "Rechazado en demo"); }
    return jsonResponse(order) as T;
  }

  if (path === "/admin/dashboard") {
    const approved = orders.filter((order) => order.status === "approved");
    return jsonResponse({
      totalRevenue: approved.reduce((sum, order) => sum + order.totalAmount, 0),
      totalTicketsSold: raffles.reduce((sum, raffle) => sum + raffle.ticketsSold, 0),
      totalTicketsAvailable: raffles.reduce((sum, raffle) => sum + raffle.totalTickets - raffle.ticketsSold, 0),
      pendingVerifications: orders.filter((order) => order.status === "pending").length,
      totalRaffles: raffles.length,
      activeRaffles: raffles.filter((raffle) => raffle.status === "active").length,
      recentOrders: orders.slice(0, 5),
      raffleMetrics: raffles.map((raffle) => ({ raffleId: raffle.id, title: raffle.title, totalRevenue: raffle.ticketsSold * raffle.ticketPrice, ticketsSold: raffle.ticketsSold, totalTickets: raffle.totalTickets, pendingOrders: orders.filter((order) => order.raffleId === raffle.id && order.status === "pending").length })),
    }) as T;
  }

  if (path === "/upload") return jsonResponse({ url: "https://placehold.co/900x1200/png?text=Archivo+Demo" }) as T;

  throw new Error(`Unhandled mock API route: ${method} ${path}`);
}

// ---------------------------------------------------------------------------
// Module-level configuration
// ---------------------------------------------------------------------------

let _baseUrl: string | null = null;
let _authTokenGetter: AuthTokenGetter | null = null;

/**
 * Set a base URL that is prepended to every relative request URL
 * (i.e. paths that start with `/`).
 *
 * Useful for Expo bundles that need to call a remote API server.
 * Pass `null` to clear the base URL.
 */
export function setBaseUrl(url: string | null): void {
  _baseUrl = url ? url.replace(/\/+$/, "") : null;
}

/**
 * Register a getter that supplies a bearer auth token.  Before every fetch
 * the getter is invoked; when it returns a non-null string, an
 * `Authorization: Bearer <token>` header is attached to the request.
 *
 * Useful for Expo bundles making token-gated API calls.
 * Pass `null` to clear the getter.
 *
 * NOTE: This function should never be used in web applications where session
 * token cookies are automatically associated with API calls by the browser.
 */
export function setAuthTokenGetter(getter: AuthTokenGetter | null): void {
  _authTokenGetter = getter;
}

function isRequest(input: RequestInfo | URL): input is Request {
  return typeof Request !== "undefined" && input instanceof Request;
}

function resolveMethod(input: RequestInfo | URL, explicitMethod?: string): string {
  if (explicitMethod) return explicitMethod.toUpperCase();
  if (isRequest(input)) return input.method.toUpperCase();
  return "GET";
}

// Use loose check for URL — some runtimes (e.g. React Native) polyfill URL
// differently, so `instanceof URL` can fail.
function isUrl(input: RequestInfo | URL): input is URL {
  return typeof URL !== "undefined" && input instanceof URL;
}

function applyBaseUrl(input: RequestInfo | URL): RequestInfo | URL {
  if (!_baseUrl) return input;
  const url = resolveUrl(input);
  // Only prepend to relative paths (starting with /)
  if (!url.startsWith("/")) return input;

  const absolute = `${_baseUrl}${url}`;
  if (typeof input === "string") return absolute;
  if (isUrl(input)) return new URL(absolute);
  return new Request(absolute, input as Request);
}

function resolveUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (isUrl(input)) return input.toString();
  return input.url;
}

function mergeHeaders(...sources: Array<HeadersInit | undefined>): Headers {
  const headers = new Headers();

  for (const source of sources) {
    if (!source) continue;
    new Headers(source).forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return headers;
}

function getMediaType(headers: Headers): string | null {
  const value = headers.get("content-type");
  return value ? value.split(";", 1)[0].trim().toLowerCase() : null;
}

function isJsonMediaType(mediaType: string | null): boolean {
  return mediaType === "application/json" || Boolean(mediaType?.endsWith("+json"));
}

function isTextMediaType(mediaType: string | null): boolean {
  return Boolean(
    mediaType &&
      (mediaType.startsWith("text/") ||
        mediaType === "application/xml" ||
        mediaType === "text/xml" ||
        mediaType.endsWith("+xml") ||
        mediaType === "application/x-www-form-urlencoded"),
  );
}

// Use strict equality: in browsers, `response.body` is `null` when the
// response genuinely has no content.  In React Native, `response.body` is
// always `undefined` because the ReadableStream API is not implemented —
// even when the response carries a full payload readable via `.text()` or
// `.json()`.  Loose equality (`== null`) matches both `null` and `undefined`,
// which causes every React Native response to be treated as empty.
function hasNoBody(response: Response, method: string): boolean {
  if (method === "HEAD") return true;
  if (NO_BODY_STATUS.has(response.status)) return true;
  if (response.headers.get("content-length") === "0") return true;
  if (response.body === null) return true;
  return false;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function looksLikeJson(text: string): boolean {
  const trimmed = text.trimStart();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

function getStringField(value: unknown, key: string): string | undefined {
  if (!value || typeof value !== "object") return undefined;

  const candidate = (value as Record<string, unknown>)[key];
  if (typeof candidate !== "string") return undefined;

  const trimmed = candidate.trim();
  return trimmed === "" ? undefined : trimmed;
}

function truncate(text: string, maxLength = 300): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function buildErrorMessage(response: Response, data: unknown): string {
  const prefix = `HTTP ${response.status} ${response.statusText}`;

  if (typeof data === "string") {
    const text = data.trim();
    return text ? `${prefix}: ${truncate(text)}` : prefix;
  }

  const title = getStringField(data, "title");
  const detail = getStringField(data, "detail");
  const message =
    getStringField(data, "message") ??
    getStringField(data, "error_description") ??
    getStringField(data, "error");

  if (title && detail) return `${prefix}: ${title} — ${detail}`;
  if (detail) return `${prefix}: ${detail}`;
  if (message) return `${prefix}: ${message}`;
  if (title) return `${prefix}: ${title}`;

  return prefix;
}

export class ApiError<T = unknown> extends Error {
  readonly name = "ApiError";
  readonly status: number;
  readonly statusText: string;
  readonly data: T | null;
  readonly headers: Headers;
  readonly response: Response;
  readonly method: string;
  readonly url: string;

  constructor(
    response: Response,
    data: T | null,
    requestInfo: { method: string; url: string },
  ) {
    super(buildErrorMessage(response, data));
    Object.setPrototypeOf(this, new.target.prototype);

    this.status = response.status;
    this.statusText = response.statusText;
    this.data = data;
    this.headers = response.headers;
    this.response = response;
    this.method = requestInfo.method;
    this.url = response.url || requestInfo.url;
  }
}

export class ResponseParseError extends Error {
  readonly name = "ResponseParseError";
  readonly status: number;
  readonly statusText: string;
  readonly headers: Headers;
  readonly response: Response;
  readonly method: string;
  readonly url: string;
  readonly rawBody: string;
  readonly cause: unknown;

  constructor(
    response: Response,
    rawBody: string,
    cause: unknown,
    requestInfo: { method: string; url: string },
  ) {
    super(
      `Failed to parse response from ${requestInfo.method} ${response.url || requestInfo.url} ` +
        `(${response.status} ${response.statusText}) as JSON`,
    );
    Object.setPrototypeOf(this, new.target.prototype);

    this.status = response.status;
    this.statusText = response.statusText;
    this.headers = response.headers;
    this.response = response;
    this.method = requestInfo.method;
    this.url = response.url || requestInfo.url;
    this.rawBody = rawBody;
    this.cause = cause;
  }
}

async function parseJsonBody(
  response: Response,
  requestInfo: { method: string; url: string },
): Promise<unknown> {
  const raw = await response.text();
  const normalized = stripBom(raw);

  if (normalized.trim() === "") {
    return null;
  }

  try {
    return JSON.parse(normalized);
  } catch (cause) {
    throw new ResponseParseError(response, raw, cause, requestInfo);
  }
}

async function parseErrorBody(response: Response, method: string): Promise<unknown> {
  if (hasNoBody(response, method)) {
    return null;
  }

  const mediaType = getMediaType(response.headers);

  // Fall back to text when blob() is unavailable (e.g. some React Native builds).
  if (mediaType && !isJsonMediaType(mediaType) && !isTextMediaType(mediaType)) {
    return typeof response.blob === "function" ? response.blob() : response.text();
  }

  const raw = await response.text();
  const normalized = stripBom(raw);
  const trimmed = normalized.trim();

  if (trimmed === "") {
    return null;
  }

  if (isJsonMediaType(mediaType) || looksLikeJson(normalized)) {
    try {
      return JSON.parse(normalized);
    } catch {
      return raw;
    }
  }

  return raw;
}

function inferResponseType(response: Response): "json" | "text" | "blob" {
  const mediaType = getMediaType(response.headers);

  if (isJsonMediaType(mediaType)) return "json";
  if (isTextMediaType(mediaType) || mediaType == null) return "text";
  return "blob";
}

async function parseSuccessBody(
  response: Response,
  responseType: "json" | "text" | "blob" | "auto",
  requestInfo: { method: string; url: string },
): Promise<unknown> {
  if (hasNoBody(response, requestInfo.method)) {
    return null;
  }

  const effectiveType =
    responseType === "auto" ? inferResponseType(response) : responseType;

  switch (effectiveType) {
    case "json":
      return parseJsonBody(response, requestInfo);

    case "text": {
      const text = await response.text();
      return text === "" ? null : text;
    }

    case "blob":
      if (typeof response.blob !== "function") {
        throw new TypeError(
          "Blob responses are not supported in this runtime. " +
            "Use responseType \"json\" or \"text\" instead.",
        );
      }
      return response.blob();
  }
}

export async function customFetch<T = unknown>(
  input: RequestInfo | URL,
  options: CustomFetchOptions = {},
): Promise<T> {
  if (MOCK_API_ENABLED) {
    return mockFetch<T>(input, options);
  }

  input = applyBaseUrl(input);
  const { responseType = "auto", headers: headersInit, ...init } = options;

  const method = resolveMethod(input, init.method);

  if (init.body != null && (method === "GET" || method === "HEAD")) {
    throw new TypeError(`customFetch: ${method} requests cannot have a body.`);
  }

  const headers = mergeHeaders(isRequest(input) ? input.headers : undefined, headersInit);

  if (
    typeof init.body === "string" &&
    !headers.has("content-type") &&
    looksLikeJson(init.body)
  ) {
    headers.set("content-type", "application/json");
  }

  if (responseType === "json" && !headers.has("accept")) {
    headers.set("accept", DEFAULT_JSON_ACCEPT);
  }

  // Attach bearer token when an auth getter is configured and no
  // Authorization header has been explicitly provided.
  if (_authTokenGetter && !headers.has("authorization")) {
    const token = await _authTokenGetter();
    if (token) {
      headers.set("authorization", `Bearer ${token}`);
    }
  }

  const requestInfo = { method, url: resolveUrl(input) };

  const response = await fetch(input, { ...init, method, headers });

  if (!response.ok) {
    const errorData = await parseErrorBody(response, method);
    throw new ApiError(response, errorData, requestInfo);
  }

  return (await parseSuccessBody(response, responseType, requestInfo)) as T;
}
