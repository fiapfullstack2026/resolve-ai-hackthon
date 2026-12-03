import bcrypt from 'bcrypt';
import type { z } from 'zod';
import { HttpError, naoAutenticado } from '../../shared/core/http-errors.js';
import type { cadastroSchema, loginSchema } from './identidade.schemas.js';
import { type ConfigSessao, emitirToken } from './token.js';
import { buscarCredenciaisPorEmail, criarUsuario } from './user.repository.js';

export const BCRYPT_CUSTO = 12;

export type Cadastro = z.infer<typeof cadastroSchema>;
export type Login = z.infer<typeof loginSchema>;

// Hash bcrypt (custo 12) de uma senha aleatória descartada. É comparado quando o e-mail não existe,
// para que e-mail inexistente e senha incorreta levem o mesmo tempo e deem a mesma resposta.
const HASH_INEXISTENTE = '$2b$12$knga72F4/tzkxbYo7PSOne2gWvf8dRIkKUc0aYQW6Rc4KotUsrZRG';

function isEmailDuplicado(error: unknown) {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 11000;
}

export async function cadastrarSolicitante({ nome, email, condominio, bloco, apartamento, senha }: Cadastro) {
  const senhaHash = await bcrypt.hash(senha, BCRYPT_CUSTO);
  try {
    return await criarUsuario({ nome, email, condominio, bloco, apartamento, senhaHash, perfil: 'SOLICITANTE' });
  } catch (error) {
    if (isEmailDuplicado(error)) {
      throw new HttpError(409, 'CONFLITO', 'Já existe uma conta com este e-mail.');
    }
    throw error;
  }
}

export async function autenticar({ email, senha }: Login, config: ConfigSessao) {
  const usuario = await buscarCredenciaisPorEmail(email);
  const hash = usuario?.senhaHash;
  const senhaConfere = await bcrypt.compare(senha, hash ?? HASH_INEXISTENTE);
  if (!usuario || !hash || !senhaConfere) throw naoAutenticado();

  return { token: emitirToken({ id: usuario.id, perfil: usuario.perfil }, config), usuario };
}
