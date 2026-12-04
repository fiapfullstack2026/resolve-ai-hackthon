import bcrypt from 'bcrypt';
import type { z } from 'zod';
import type { EnviadorEmail } from '../../shared/core/email.js';
import { entradaInvalida, HttpError, naoAutenticado } from '../../shared/core/http-errors.js';
import { buscarCondominioPorConvite } from './condominio.repository.js';
import { hashConvite } from './convite.js';
import type { cadastroSchema, loginSchema, redefinirSenhaSchema } from './identidade.schemas.js';
import {
  gerarTokenDeRedefinicao, hashTokenDeRedefinicao, montarEmailDeRedefinicao, montarLinkDeRedefinicao,
} from './redefinicao-senha.js';
import { consumirToken, removerTokensDoUsuario, substituirTokenDoUsuario } from './redefinicao-senha.repository.js';
import { type ConfigSessao, emitirToken } from './token.js';
import { atualizarSenha, buscarCredenciaisPorEmail, buscarUsuarioPorEmail, criarUsuario } from './user.repository.js';

export const BCRYPT_CUSTO = 12;

export type Cadastro = z.infer<typeof cadastroSchema>;
export type Login = z.infer<typeof loginSchema>;
export type RedefinirSenha = z.infer<typeof redefinirSenhaSchema>;

export interface ConfigRecuperacao {
  enviador: EnviadorEmail;
  /** URL do frontend, de `APP_URL_BASE`. Nunca vem de cabeçalhos da requisição. */
  urlBase: string;
  validadeMinutos: number;
}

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

/**
 * Gera o token e envia o e-mail, se a conta existir. Não revela nada a quem chamou: devolve vazio nos dois casos,
 * e a rota já respondeu 202 antes de chamar isto, então nem o tempo de resposta distingue os casos. Falhas são
 * registradas sem e-mail nem token.
 */
export async function solicitarRedefinicaoDeSenha(email: string, config: ConfigRecuperacao, agora: () => Date = () => new Date()) {
  const usuario = await buscarUsuarioPorEmail(email);
  if (!usuario) return;

  const token = gerarTokenDeRedefinicao();
  const expiraEm = new Date(agora().getTime() + config.validadeMinutos * 60_000);
  await substituirTokenDoUsuario(usuario._id, hashTokenDeRedefinicao(token), expiraEm);

  const { assunto, texto } = montarEmailDeRedefinicao({
    nome: usuario.nome,
    link: montarLinkDeRedefinicao(config.urlBase, token),
    validadeMinutos: config.validadeMinutos,
  });
  await config.enviador.enviar({ para: usuario.email, assunto, texto });
}

/**
 * Troca a senha com um token válido. Token inexistente, expirado ou já usado dá o mesmo 400 genérico. O token é
 * consumido antes do bcrypt, então um token inválido não custa o hash e um válido só funciona uma vez. Se o
 * bcrypt ou a gravação falharem depois do consumo, o usuário pede um novo link.
 */
export async function redefinirSenha({ token, senha }: RedefinirSenha, agora: () => Date = () => new Date()) {
  const usuarioId = await consumirToken(hashTokenDeRedefinicao(token), agora());
  if (!usuarioId) throw entradaInvalida();

  const senhaHash = await bcrypt.hash(senha, BCRYPT_CUSTO);
  const atualizada = await atualizarSenha(usuarioId, senhaHash, agora());
  if (!atualizada) throw entradaInvalida();
  // Qualquer outro link pendente deixa de valer junto com a senha antiga.
  await removerTokensDoUsuario(usuarioId);
}
