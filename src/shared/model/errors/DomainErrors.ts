/**
 * Hierarquia base de erros de domínio da aplicação.
 * Nenhuma camada acima de Infra deve lidar com códigos HTTP ou exceções brutas de SDK.
 */
export class DomainError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly details?: unknown;

  constructor(message: string, code = "DOMAIN_ERROR", status?: number, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/** Violação de regra de entrada ou invariante de negócio. */
export class ValidationError extends DomainError {
  constructor(message: string, code = "VALIDATION_ERROR", status = 400, details?: unknown) {
    super(message, code, status, details);
  }
}

/** Falha de autenticação, credenciais inválidas ou sessão expirada. */
export class AuthError extends DomainError {
  constructor(message: string, code = "AUTH_ERROR", status = 401, details?: unknown) {
    super(message, code, status, details);
  }
}

/** Erro de comunicação, indisponibilidade ou resposta inesperada da fonte de dados. */
export class DataSourceError extends DomainError {
  constructor(message: string, code = "DATASOURCE_ERROR", status?: number, details?: unknown) {
    super(message, code, status, details);
  }
}

/** Conflito de revisão otimista ou unicidade de registro. */
export class ConflictError extends DomainError {
  constructor(message: string, code = "CONFLICT_ERROR", status = 409, details?: unknown) {
    super(message, code, status, details);
  }
}

/** Limite de tamanho, cota ou taxa excedido. */
export class QuotaExceededError extends DomainError {
  constructor(message: string, code = "QUOTA_EXCEEDED", status = 429, details?: unknown) {
    super(message, code, status, details);
  }
}
