// src/api/reggypos.ts

import FormData from 'form-data';
import fs from 'fs';
import { AsyncLocalStorage } from 'async_hooks';
import fetchh from 'node-fetch';

// Constants
// URL of your ReggyPOS API (REGGYPOS_API_URL in .env), without a trailing slash.
export const REGGYPOS_ONLINE_API_BASE = (process.env.REGGYPOS_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
// Fallback API used in offline mode (a local ReggyPOS API on the shop network); defaults to the main API.
export const REGGYPOS_API_BASE: string = (process.env.REGGYPOS_OFFLINE_API_URL || REGGYPOS_ONLINE_API_BASE).replace(/\/+$/, '');

// Global API mode setting
let globalApiMode: 'online' | 'offline' | 'hybrid' = 'online';
let internetAvailable = true;
export function setInternetAvailable(status: false | true) {
  internetAvailable = status;
}
export function getInternetAvailable(): false | true {
  return internetAvailable;
}

// Functions to manage global API mode
export function setGlobalApiMode(mode: 'online' | 'offline' | 'hybrid') {
  console.log(`🌐 Global API mode set to: ${mode}`);
  if (internetAvailable == false) {
    globalApiMode = "offline"
    return;
  }
  globalApiMode = mode;
}
export function getGlobalApiMode(): 'online' | 'offline' | 'hybrid' {
  return globalApiMode;
}

// --- Online upstream circuit breaker -------------------------------------
// The proxy forwards to the online ReggyPOS API first. When that host is
// unreachable, EVERY request used to pay a full failed round-trip before
// falling back to the local source — making data-heavy pages slow.
//
// To avoid that, online reads time out quickly, and after a failure we "open"
// a short-lived circuit so subsequent reads skip the doomed online attempt and
// go straight to the working source. A successful online call (or the cooldown
// elapsing) closes the circuit again, so it self-heals when the server returns.
// When a genuinely different local source exists we fail fast (4s) and fall
// back to it. When "local" is the SAME host as online there is nothing to fall
// back to, so a short first attempt only makes slow-but-healthy endpoints
// (reports, product summaries) run twice — give the single attempt more room.
const ONLINE_REQUEST_TIMEOUT_MS = REGGYPOS_API_BASE !== REGGYPOS_ONLINE_API_BASE ? 4000 : 12000;
const LOCAL_REQUEST_TIMEOUT_MS =
  REGGYPOS_API_BASE !== REGGYPOS_ONLINE_API_BASE ? 15000 : 6000; // same-host retry stays short
const CIRCUIT_OPEN_MS = 30000; // skip online reads for 30s after a failure
let onlineCircuitOpenUntil = 0;

// Only skip the online attempt when there is a genuinely DIFFERENT local
// source to fall back to. If the local and online bases are the same host,
// skipping gains nothing and could serve empty fallbacks during a blip — so in
// that case we keep online-first behaviour (still protected by the timeout).
const hasDistinctLocalSource = REGGYPOS_API_BASE !== REGGYPOS_ONLINE_API_BASE;

function isOnlineCircuitOpen(): boolean {
  return hasDistinctLocalSource && Date.now() < onlineCircuitOpenUntil;
}
function tripOnlineCircuit(): void {
  onlineCircuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
}
function resetOnlineCircuit(): void {
  onlineCircuitOpenUntil = 0;
}

// fetch() with an abort-based timeout so a slow/unreachable host can't freeze
// a request indefinitely.
async function fetchWithTimeout(
  url: string,
  options: ReggyPOSRequestOptions,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Types
export interface ReggyPOSRequestOptions extends RequestInit {
  headers?: Record<string, string>;
}

export type ReggyPOSResponse =
  | Record<string, unknown>
  | Blob
  | { success: boolean; offline?: boolean; message?: string }
  | null | [];
// Normalize headers helper
const isWriteMethod = (options: ReggyPOSRequestOptions = {}): boolean => {
  const method = String(options.method || 'GET').toUpperCase();
  return method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
};
const normalizeHeaders = (headers: Record<string, string> = {}): Record<string, string> => {
  return Object.keys(headers).reduce((acc, key) => {
    acc[key.toLowerCase()] = headers[key];
    return acc;
  }, {} as Record<string, string>);
};
export async function makeOnlineFormDataSyncDumpCall(payload: { downloadUrl?: any; latestSyncTime: any; id: any; status: any; filePath?: any; }) {
  try {

    const form = new FormData();
    form.append('file', fs.createReadStream(payload.downloadUrl));
    form.append('latestSyncTime', payload.latestSyncTime);
    form.append('id', payload.id);
    form.append('status', payload.status);

    const res = await fetchh(`${REGGYPOS_ONLINE_API_BASE}/sync/dump/online`, {
      method: 'POST',
      headers: form.getHeaders(),
      body: form
    });
    return await res.json();

  } catch (error) {
    // console.log('🚨 Online sync dump error:', error);
    return {
      success: false,
      offline: false,
      message: `sync dump error`,
    };
  }
}
// Main online request
export async function makeOnlineReggyPOSRequest(
  endpoint: string,
  options: ReggyPOSRequestOptions = {}
): Promise<ReggyPOSResponse> {
  const url = `${REGGYPOS_ONLINE_API_BASE}${endpoint}`;
  console.log(`🌐 Attempting online request for ${url}`);
  const headers = normalizeHeaders(options.headers);

  if (!headers['content-type']) {
    headers['content-type'] = 'application/json';
  }

  const response = await fetchWithTimeout(url, { ...options, headers }, ONLINE_REQUEST_TIMEOUT_MS);

  if (!response.ok) {
    let errorData: any = { success: false, offline: false, message: `HTTP error ${response.status}`, httpStatus: response.status };
    try {
      const body = await response.json();
      errorData = { ...body, success: false, offline: false, httpStatus: response.status };
    } catch { /* keep default */ }
    // Surface the real upstream rejection — otherwise it gets masked by the
    // graceful-fallback path and the caller can't tell why a write failed.
    console.log(`🛑 Upstream ${options.method || 'GET'} ${url} -> ${response.status}:`, JSON.stringify(errorData));
    return errorData;
  }

  const contentType = response.headers.get('content-type') ?? '';

  if (contentType.includes('application/json')) {
    try {
      return await response.json();
    } catch (error) {
      console.warn(`Failed to parse JSON body:`, error);
      return {};
    }
  }

  if (
    contentType.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') ||
    contentType.includes('application/octet-stream') ||
    contentType.includes('application/excel')
  ) {
    return await response.blob();
  }

  return { success: true };
}

// Local request
export async function makeLocalReggyPOSRequest(
  endpoint: string,
  options: ReggyPOSRequestOptions = {}
): Promise<ReggyPOSResponse> {
  const url = `${REGGYPOS_API_BASE}${endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    ...options.headers
  };

  let response: Response;
  console.log(url, headers)
  try {
    response = await fetchWithTimeout(url, { ...options, headers }, LOCAL_REQUEST_TIMEOUT_MS);
  } catch (fetchError: any) {
    console.log(`🚨 Local API request failed: ${fetchError.message}`);
    throw fetchError;
  }
  console.log(`🌐 Attempting local request for ${response}`);
  if (!response) {
    throw new Error(`Local API request failed: no response for ${url}`);
  }

  return await response.json();
}

// Smart request with fallback logic using global API mode
// The incoming request, so upstream calls made without an explicit
// Authorization header can carry the caller's token (the upstream rejects
// unauthenticated reads with 401 "Access token required").
const requestContext = new AsyncLocalStorage<{ headers: Record<string, any> }>();
export function callerAuthContext(req: any, _res: any, next: () => void) {
  requestContext.run(req, next);
}
const NO_AUTH_ENDPOINTS = /^\/(auth\/(login|register)|attendants\/login)/;

export async function makeReggyPOSRequest(
  endpoint: string,
  options: ReggyPOSRequestOptions = {}
): Promise<ReggyPOSResponse> {
  const callerAuth = requestContext.getStore()?.headers?.authorization;
  if (
    callerAuth &&
    !NO_AUTH_ENDPOINTS.test(endpoint) &&
    !Object.keys(options.headers || {}).some((k) => k.toLowerCase() === 'authorization')
  ) {
    options = { ...options, headers: { ...(options.headers || {}), Authorization: callerAuth } };
  }

  const apiMode = getGlobalApiMode();
  console.log(`🌐 Making request for ${endpoint} using API mode: ${apiMode}`);

  switch (apiMode) {
    case 'online':
      // Online only - try online API, fallback to graceful if fails.
      // When the online upstream has recently failed, skip it for READS and go
      // straight to the local source — otherwise every read pays a failed
      // round-trip. Writes always still attempt online first (correctness).
      if (!isWriteMethod(options) && isOnlineCircuitOpen()) {
        try {
          return await makeLocalReggyPOSRequest(endpoint, options);
        } catch (localError) {
          console.log(`🏠 Local API error for ${endpoint}, using graceful fallback...`);
          return gracefulFallback(endpoint);
        }
      }
      try {
        let response: any = await makeOnlineReggyPOSRequest(endpoint, options);
        // Reached the upstream (even an HTTP error means it's online) -> heal.
        resetOnlineCircuit();
        console.log(`🌐 Online API response for ${endpoint}:`);
        if (response.success === false) {
          // A definitive upstream HTTP error (4xx/5xx) on a write must NOT be
          // masked as a fake-success []. Surface it so the route can return the
          // real status/message and the cashier knows the sale didn't save.
          if (isWriteMethod(options) && response.httpStatus) {
            return response;
          }
          // No separate offline API: asking the same server again can't help,
          // so pass the real error (e.g. 401 for a deleted account) through.
          if (response.httpStatus && !hasDistinctLocalSource) {
            return response;
          }
          try {
            let localresponse = await makeLocalReggyPOSRequest(endpoint, options);
            return localresponse;
          } catch (localError) {
            console.log(`🏠 Local API error for ${endpoint}, using graceful fallback...`);
            return gracefulFallback(endpoint);
          }
        }
        return response;
      } catch (onlineError) {
        // Online upstream unreachable/timed out: open the circuit so the next
        // reads skip it for a cooldown instead of each paying this failure.
        tripOnlineCircuit();
        console.log(`🌐 Online API error for ${endpoint}, using graceful fallback... ${onlineError}`);
        // Same host and it timed out: retrying it would just wait again
        // (this was the 4s + 15s = 19s stall). Fail fast instead.
        if (!hasDistinctLocalSource && (onlineError as any)?.name === 'AbortError') {
          return gracefulFallback(endpoint);
        }
        try {
          return await makeLocalReggyPOSRequest(endpoint, options);
        } catch (localError) {
          console.log(`🏠 Local API error for ${endpoint}, using graceful fallback...`);
          return gracefulFallback(endpoint);
        }
      }

    case 'offline':
      // Offline only - try local API, fallback to graceful if fails
      try {
        return await makeLocalReggyPOSRequest(endpoint, options);
      } catch (localError) {
        console.log(`🏠 Local API error for ${endpoint}, using graceful fallback...`);
        return gracefulFallback(endpoint);
      }

    case 'hybrid':
      try {
        let response: any = await makeOnlineReggyPOSRequest(endpoint, options);
        console.log(`🌐 Online API response for ${endpoint}:`);
        if (response.success === false) {
          // Don't mask a definitive upstream write error as fake-success [].
          if (isWriteMethod(options) && response.httpStatus) {
            return response;
          }
          // No separate offline API: asking the same server again can't help,
          // so pass the real error (e.g. 401 for a deleted account) through.
          if (response.httpStatus && !hasDistinctLocalSource) {
            return response;
          }
          try {
            let localresponse = await makeLocalReggyPOSRequest(endpoint, options);
            return localresponse;
          } catch (localError) {
            console.log(`🏠 Local API error for ${endpoint}, using graceful fallback...`);
            return gracefulFallback(endpoint);
          }
        }
        return response;
      } catch (onlineError) {
        console.log(`🌐 Online API error for ${endpoint}, trying local fallback...`);
        try {
          return await makeLocalReggyPOSRequest(endpoint, options);
        } catch (localError) {
          console.log(`🏠 Local API error for ${endpoint}, using graceful fallback...`);
          return gracefulFallback(endpoint);
        }
      }
    default:
      // Hybrid - try online first, then local, then graceful fallback
      try {
        return await makeOnlineReggyPOSRequest(endpoint, options);
      } catch (onlineError) {
        console.log(`🌐 Online API error for ${endpoint}, trying local fallback...`);
        try {
          return await makeLocalReggyPOSRequest(endpoint, options);
        } catch (localError) {
          console.log(`🏠 Local API error for ${endpoint}, using graceful fallback...`);
          return gracefulFallback(endpoint);
        }
      }
  }
}

// Binary-capable variant of makeReggyPOSRequest: returns the raw Response so
// callers can stream file downloads (Excel/PDF exports). Reuses the same
// base-URL resolution, per-attempt timeouts, and online circuit breaker —
// during an outage a download fails fast instead of hanging.
export async function makeReggyPOSBinaryRequest(
  endpoint: string,
  options: ReggyPOSRequestOptions = {}
): Promise<Response> {
  const headers = normalizeHeaders(options.headers);

  const attempt = (base: string, timeoutMs: number) =>
    fetchWithTimeout(`${base}${endpoint}`, { ...options, headers }, timeoutMs);

  // Recently-failed online upstream: skip straight to the local source when a
  // genuinely different one exists (same rule as JSON reads).
  if (!isWriteMethod(options) && isOnlineCircuitOpen()) {
    return attempt(REGGYPOS_API_BASE, LOCAL_REQUEST_TIMEOUT_MS);
  }

  try {
    const response = await attempt(REGGYPOS_ONLINE_API_BASE, ONLINE_REQUEST_TIMEOUT_MS);
    resetOnlineCircuit(); // reached the upstream — heal the circuit
    return response;
  } catch (onlineError) {
    tripOnlineCircuit();
    if (hasDistinctLocalSource) {
      return attempt(REGGYPOS_API_BASE, LOCAL_REQUEST_TIMEOUT_MS);
    }
    throw onlineError;
  }
}

// Fallback for offline or multi-failure
const gracefulFallback = (endpoint: string): ReggyPOSResponse => {
  if (endpoint.includes('/auth/admin/')) return null;
  return [];

};
