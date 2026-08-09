const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

export class ApiRequestError extends Error {
  status: number;
  errors?: Array<{ path: string; message: string }>;

  constructor(status: number, message: string, errors?: Array<{ path: string; message: string }>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

function getToken(): string | null {
  return localStorage.getItem('fundsroom_token');
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: object;
}

function buildQuery(query?: object): string {
  if (!query) return '';
  const params = new URLSearchParams();
  Object.entries(query as Record<string, unknown>).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getToken();

  const res = await fetch(`${API_URL}${path}${buildQuery(options.query)}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let json: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const errorBody = json as { message?: string; errors?: Array<{ path: string; message: string }> } | null;
    if (res.status === 401 && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiRequestError(res.status, errorBody?.message ?? 'Something went wrong', errorBody?.errors);
  }

  return json as T;
}
