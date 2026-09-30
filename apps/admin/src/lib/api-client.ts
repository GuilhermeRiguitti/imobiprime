const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

export class ApiError extends Error {
  status: number;
  body?: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }

  get isUnauthorized() {
    return this.status === 401;
  }
  get isForbidden() {
    return this.status === 403;
  }
  /** Carência de billing vencida: só a tela de assinatura funciona (ADR-024). */
  get isBillingLocked() {
    return (
      this.status === 402 &&
      typeof this.body === 'object' &&
      this.body !== null &&
      (this.body as { code?: unknown }).code === 'BILLING_LOCKED'
    );
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown };

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options;

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    // SEGURANÇA: envia sempre o cookie de sessão (iron-session, httpOnly + sameSite).
    // Nenhum token fica acessível ao JavaScript — imune a roubo por XSS.
    // A autorização (tenant + role) é resolvida e validada SEMPRE no servidor.
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let parsed: { message?: string | string[] } | undefined;
    try {
      parsed = await res.json();
    } catch {
      /* resposta sem corpo JSON */
    }
    const raw = parsed?.message ?? res.statusText ?? 'Erro na requisição';
    const message = Array.isArray(raw) ? raw.join(', ') : raw;
    throw new ApiError(res.status, message, parsed);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
