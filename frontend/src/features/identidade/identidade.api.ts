import { apiPost } from '../../shared/core/api';

/** Schema `Usuario` do OpenAPI. */
export type Usuario = {
  id: string;
  nome: string;
  email: string;
  /** Presente em contas SOLICITANTE. */
  bloco?: string;
  apartamento?: string;
  perfil: 'SOLICITANTE' | 'GESTOR';
  createdAt: string;
  updatedAt: string;
};

/** Schema `Cadastro` do OpenAPI. */
export type Cadastro = { nome: string; email: string; bloco: string; apartamento: string; senha: string };

export function cadastrar(dados: Cadastro) {
  return apiPost<Usuario>('/auth/cadastro', dados);
}
