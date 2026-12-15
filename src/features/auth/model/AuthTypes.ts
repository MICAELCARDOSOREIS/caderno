/**
 * Entidade de usuário autenticado no domínio de autenticação.
 */
export type AuthUser = {
  name: string;
  email: string;
  authenticated: boolean;
};

/**
 * Credenciais para início de sessão.
 */
export type AuthCredentials = {
  email: string;
  password: string;
};

/**
 * Dados necessários para criação de nova conta.
 */
export type RegisterInput = {
  name: string;
  email: string;
  password: string;
};

/**
 * Dados necessários para redefinição de senha com código de recuperação.
 */
export type RecoveryResetInput = {
  email: string;
  code: string;
  newPassword: string;
};

/**
 * Resultado de sessão autenticada retornado pela camada de dados.
 */
export type AuthSessionResult = {
  user: AuthUser;
  revision: number;
};
