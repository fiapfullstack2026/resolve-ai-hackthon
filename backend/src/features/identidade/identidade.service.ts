import bcrypt from 'bcrypt';
import type { z } from 'zod';
import { HttpError } from '../../shared/core/http-errors.js';
import type { cadastroSchema } from './identidade.schemas.js';
import { criarUsuario } from './user.repository.js';

export const BCRYPT_CUSTO = 12;

export type Cadastro = z.infer<typeof cadastroSchema>;

function isEmailDuplicado(error: unknown) {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 11000;
}

export async function cadastrarSolicitante({ nome, email, bloco, apartamento, senha }: Cadastro) {
  const senhaHash = await bcrypt.hash(senha, BCRYPT_CUSTO);
  try {
    return await criarUsuario({ nome, email, bloco, apartamento, senhaHash, perfil: 'SOLICITANTE' });
  } catch (error) {
    if (isEmailDuplicado(error)) {
      throw new HttpError(409, 'CONFLITO', 'Já existe uma conta com este e-mail.');
    }
    throw error;
  }
}
