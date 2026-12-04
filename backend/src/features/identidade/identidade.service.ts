import bcrypt from 'bcrypt';
import type { z } from 'zod';
import { entradaInvalida, HttpError, naoAutenticado } from '../../shared/core/http-errors.js';
import { buscarCondominioPorConvite } from './condominio.repository.js';
import { hashConvite } from './convite.js';
import type { cadastroSchema, loginSchema } from './identidade.schemas.js';
import { type ConfigSessao, emitirToken } from './token.js';
import { buscarCredenciaisPorEmail, criarUsuario } from './user.repository.js';

export const BCRYPT_CUSTO = 12;

export type Cadastro = z.infer<typeof cadastroSchema>;
export type Login = z.infer<typeof loginSchema>;

// Hash bcrypt (custo 12) de uma senha aleatória descartada. É comparado quando o e-mail não existe,
// para que e-mail inexistente e senha incorreta levem o mesmo tempo e deem a mesma resposta.
const HASH_INEXISTENTE = '$2b$12$knga72F4/tzkxbYo7PSOne2gWvf8dRIkKUc0aYQW6Rc4KotUsrZRG';

/** Mesma resposta de qualquer 400, mas distinguível por quem conta convites inválidos para o limite de tentativas. */
export class ConviteInvalidoError extends HttpError {
  constructor() {
    const { status, codigo, mensagem } = entradaInvalida();
    super(status, codigo, mensagem);
  }
}

function isEmailDuplicado(error: unknown) {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 11000;
}

export async function cadastrarSolicitante({ nome, email, codigoConvite, bloco, apartamento, senha }: Cadastro) {
  // O convite define o condomínio. Convite desconhecido ou rotacionado dá o mesmo 400 genérico de qualquer entrada
  // inválida, sem revelar se há condomínio. É conferido antes do bcrypt e antes do e-mail, que só aparece como 409
  // para quem tem um convite válido.
  const condominio = await buscarCondominioPorConvite(hashConvite(codigoConvite));
  if (!condominio) throw new ConviteInvalidoError();

  const senhaHash = await bcrypt.hash(senha, BCRYPT_CUSTO);
  try {
    return await criarUsuario({ nome, email, condominioId: condominio._id, bloco, apartamento, senhaHash, perfil: 'SOLICITANTE' });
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
