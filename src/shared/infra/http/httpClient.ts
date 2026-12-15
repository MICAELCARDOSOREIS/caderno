import {
  AuthError,
  ConflictError,
  DataSourceError,
  DomainError,
  QuotaExceededError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface HttpRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  cache?: RequestCache;
  keepalive?: boolean;
  defaultErrorMessage?: string;
}

export interface IHttpClient {
  request<T>(url: string, options?: HttpRequestOptions): Promise<T>;
  get<T>(url: string, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T>;
  post<T>(url: string, body?: unknown, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T>;
  put<T>(url: string, body?: unknown, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T>;
  patch<T>(url: string, body?: unknown, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T>;
  delete<T>(url: string, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T>;
}

function mapStatusToDomainError(status: number, message: string, details?: unknown): DomainError {
  if (status === 400 || status === 422) {
    return new ValidationError(message, "HTTP_VALIDATION_ERROR", status, details);
  }
  if (status === 401 || status === 403) {
    return new AuthError(message, "HTTP_AUTH_ERROR", status, details);
  }
  if (status === 409) {
    return new ConflictError(message, "HTTP_CONFLICT_ERROR", status, details);
  }
  if (status === 413 || status === 429) {
    return new QuotaExceededError(message, "HTTP_QUOTA_EXCEEDED", status, details);
  }
  return new DataSourceError(message, "HTTP_DATASOURCE_ERROR", status, details);
}

async function extractErrorInfo(
  response: Response,
  fallback: string,
): Promise<{ message: string; details?: unknown }> {
  try {
    const contentType = response.headers?.get("content-type") ?? "";
    if (!contentType || contentType.includes("application/json")) {
      const payload = (await response.json()) as { error?: unknown; message?: unknown };
      if (typeof payload?.error === "string" && payload.error.trim().length > 0) {
        return { message: payload.error, details: payload };
      }
      if (typeof payload?.message === "string" && payload.message.trim().length > 0) {
        return { message: payload.message, details: payload };
      }
      return { message: fallback, details: payload };
    }
    const text = await response.text();
    if (text.trim().length > 0 && text.trim().length <= 300) {
      return { message: text.trim() };
    }
  } catch {
    // Mantém a mensagem padrão caso o corpo não seja legível.
  }
  return { message: fallback };
}

/**
 * Cliente HTTP da camada Infra: valida `response.ok` e traduz falhas técnicas em `DomainError`.
 */
export class FetchHttpClient implements IHttpClient {
  async request<T>(url: string, options: HttpRequestOptions = {}): Promise<T> {
    const {
      method = "GET",
      body,
      headers = {},
      signal,
      cache,
      keepalive,
      defaultErrorMessage = "Não foi possível concluir a comunicação com o servidor.",
    } = options;

    const needsJsonContentType =
      !(body instanceof FormData) && (body !== undefined || method !== "GET");
    const mergedHeaders: Record<string, string> = {
      ...(needsJsonContentType ? { "Content-Type": "application/json" } : {}),
      ...headers,
    };

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: mergedHeaders,
        body:
          body === undefined
            ? undefined
            : body instanceof FormData
              ? body
              : JSON.stringify(body),
        signal,
        ...(cache ? { cache } : {}),
        ...(keepalive !== undefined ? { keepalive } : {}),
      });
    } catch {
      throw new DataSourceError("Sem conexão com o servidor.", "NETWORK_ERROR");
    }

    if (!response.ok) {
      const { message, details } = await extractErrorInfo(response, defaultErrorMessage);
      throw mapStatusToDomainError(response.status, message, details);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers?.get("content-type") ?? "";
    if (!contentType || contentType.includes("application/json")) {
      try {
        return (await response.json()) as T;
      } catch {
        return undefined as T;
      }
    }

    return (await response.text()) as unknown as T;
  }

  get<T>(url: string, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(url, { ...options, method: "GET" });
  }

  post<T>(url: string, body?: unknown, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(url, { ...options, method: "POST", body });
  }

  put<T>(url: string, body?: unknown, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(url, { ...options, method: "PUT", body });
  }

  patch<T>(url: string, body?: unknown, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(url, { ...options, method: "PATCH", body });
  }

  delete<T>(url: string, options?: Omit<HttpRequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(url, { ...options, method: "DELETE" });
  }
}

export const httpClient: IHttpClient = new FetchHttpClient();
