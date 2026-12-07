const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { kind = 'unknown', status } = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind; // config | network | invalid | server | client
    this.status = status;
  }
}

export async function request({ method = 'GET', path, body }) {
  if (!BASE_URL) {
    throw new ApiError(
      'The backend URL is not configured. Set VITE_API_BASE_URL in your .env file and restart the app.',
      { kind: 'config' }
    );
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'include',
    });
  } catch {
    throw new ApiError('Unable to reach the server. Check your internet connection and confirm the backend is running.', {
      kind: 'network',
    });
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (response.ok) throw new ApiError('The server returned a response that could not be read.', { kind: 'invalid', status: response.status });
    }
  }

  if (!response.ok) {
    const serverMessage = data && (data.message || data.error);
    const isServer = response.status >= 500;
    throw new ApiError(
      typeof serverMessage === 'string'
        ? serverMessage
        : isServer
        ? 'The server ran into a problem. Please try again in a moment.'
        : `The request failed (status ${response.status}).`,
      { kind: isServer ? 'server' : 'client', status: response.status }
    );
  }
  return data;
}
