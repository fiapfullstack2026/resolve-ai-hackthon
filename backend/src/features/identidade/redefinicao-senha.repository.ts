import type { Types } from 'mongoose';
import { RedefinicaoSenha } from './redefinicao-senha.model.js';

/** Guarda o token do usuário e invalida os anteriores: só o pedido mais recente vale. */
export async function substituirTokenDoUsuario(usuarioId: Types.ObjectId, tokenHash: string, expiraEm: Date) {
  await RedefinicaoSenha.deleteMany({ usuarioId });
  await RedefinicaoSenha.create({ usuarioId, tokenHash, expiraEm });
}

/**
 * Consome o token em uma única operação atômica: só um chamador recebe o usuário, e só se o token existir e não
 * tiver expirado. Duas requisições simultâneas com o mesmo token não conseguem as duas redefinir a senha.
 */
export async function consumirToken(tokenHash: string, agora: Date) {
  const consumido = await RedefinicaoSenha.findOneAndDelete({ tokenHash, expiraEm: { $gt: agora } }).lean().exec();
  return consumido ? consumido.usuarioId : null;
}

export async function removerTokensDoUsuario(usuarioId: Types.ObjectId) {
  await RedefinicaoSenha.deleteMany({ usuarioId });
}
