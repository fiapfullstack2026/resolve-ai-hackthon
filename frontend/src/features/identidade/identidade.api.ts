import { apiGet, apiPost } from '../../shared/core/api';

/** Schema `CondominioResumo` do OpenAPI. */
export type CondominioResumo = { id: string; nome: string };

/** Schema `Usuario` do OpenAPI. */
export type Usuario = {
  id: string;
  nome: string;
  email: string;
  /** Condomínio do SOLICITANTE (1:1). */
  condominio?: CondominioResumo;
  /** Condomínios do GESTOR (1:n). */
  condominios?: CondominioResumo[];
  /** Unidade do SOLICITANTE. */
  bloco?: string;
  apartamento?: string;
  perfil: 'SOLICITANTE' | 'GESTOR';
  createdAt: string;
  updatedAt: string;
};

/** Schema `Cadastro` do OpenAPI. */
export type Cadastro = { nome: string; email: string; codigoConvite: string; bloco: string; apartamento: string; senha: string };

export function cadastrar(dados: Cadastro) {
  return apiPost<Usuario>('/auth/cadastro', dados);
}

/** Schema `Login` do OpenAPI. */
export type Login = { email: string; senha: string };

/** Schema `Sessao` do OpenAPI. */
export type Sessao = { token: string; usuario: Usuario };

export function entrar(credenciais: Login) {
  return apiPost<Sessao>('/auth/login', credenciais);
}

/** `GET /auth/me`: valida o token e devolve o usuário atual. */
export function consultarSessao(token: string) {
  return apiGet<Usuario>('/auth/me', token);
}

/** `POST /auth/esqueci-senha`: responde 202 sem corpo, exista a conta ou não. */
export function pedirRedefinicaoDeSenha(email: string) {
  return apiPost<null>('/auth/esqueci-senha', { email });
}

/** `POST /auth/redefinir-senha`: troca a senha com o token do link do e-mail. Responde 204 sem corpo. */
export function redefinirSenha(dados: { token: string; senha: string }) {
  return apiPost<null>('/auth/redefinir-senha', dados);
}
