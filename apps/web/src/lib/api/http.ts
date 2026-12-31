import { API_BASE_URL } from '../config';
import { getStoredToken } from './session';
import { ApiError } from './types';

export interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function timeoutSignal(timeoutMs: number, signal?: AbortSignal): AbortSignal {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const abort = () => {
    clearTimeout(timer);
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      abort();
    } else {
      signal.addEventListener('abort', abort, { once: true });
    }
  }

  controller.signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer);
    },
    { once: true },
  );

  return controller.signal;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers = new Headers();
  const token = getStoredToken();

  if (options.auth !== false && token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: timeoutSignal(options.timeoutMs ?? 15000, options.signal),
    });
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? 'A API demorou demais para responder.'
        : 'Não foi possível conectar à API.';
    throw new ApiError(message, 0, 'NETWORK');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const payload = text ? safeJson(text) : null;

  if (!response.ok) {
    throw new ApiError(
      readErrorMessage(payload) ?? `Erro ${response.status} ao chamar ${path}`,
      response.status,
      'HTTP',
    );
  }

  return payload as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function readErrorMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object' || !('message' in payload)) {
    return null;
  }

  return typeof payload.message === 'string' ? payload.message : null;
}

export async function probeApi(): Promise<boolean> {
  try {
    const health = await fetch(`${API_BASE_URL}/health`, {
      signal: timeoutSignal(2500),
    });
    if (!health.ok) {
      return false;
    }

    const projects = await fetch(`${API_BASE_URL}/projects`, {
      signal: timeoutSignal(2500),
    });

    return projects.status !== 404;
  } catch {
    return false;
  }
}
