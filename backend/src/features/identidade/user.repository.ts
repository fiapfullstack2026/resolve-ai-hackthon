import type { Types } from 'mongoose';
import { type IUser, User } from './user.model.js';

export type NovoUsuario = Pick<IUser, 'nome' | 'email' | 'condominioId' | 'condominios' | 'bloco' | 'apartamento' | 'senhaHash' | 'perfil'>;

// A resposta da API expõe o condomínio como { id, nome }, então toda consulta que vira resposta popula o vínculo.
const VINCULOS = [{ path: 'condominioId', select: 'nome' }, { path: 'condominios', select: 'nome' }];

export async function criarUsuario(dados: NovoUsuario) {
  return (await User.create(dados)).populate(VINCULOS);
}

export function buscarUsuarioPorEmail(email: string) {
  return User.findOne({ email: email.trim().toLowerCase() }).exec();
}

/** Inclui o `senhaHash`, que o model omite por padrão. Use só para verificar credenciais. */
export function buscarCredenciaisPorEmail(email: string) {
  return User.findOne({ email: email.trim().toLowerCase() }).select('+senhaHash').populate(VINCULOS).exec();
}

export function buscarUsuarioPorId(id: string) {
  // Id malformado nunca existe: evita o CastError do Mongoose.
  if (!/^[0-9a-f]{24}$/i.test(id)) return Promise.resolve(null);
  return User.findById(id).populate(VINCULOS).exec();
}

/**
 * Cria a conta GESTOR só se o e-mail ainda não existir, em uma operação atômica (upsert com `$setOnInsert`):
 * duas execuções simultâneas não duplicam nem sobrescrevem. Retorna `true` se criou.
 */
export async function criarGestorSeAusente(dados: Pick<NovoUsuario, 'nome' | 'email' | 'senhaHash'> & { condominios: Types.ObjectId[] }) {
  const agora = new Date();
  const resultado = await User.updateOne(
    { email: dados.email },
    { $setOnInsert: { ...dados, perfil: 'GESTOR', createdAt: agora, updatedAt: agora } },
    { upsert: true, timestamps: false, runValidators: true },
  );
  return resultado.upsertedCount === 1;
}

/**
 * Acrescenta condomínios a um GESTOR existente (`$addToSet`): nunca remove vínculos nem altera nome ou senha.
 * Retorna `true` se algum vínculo novo foi gravado.
 */
export async function acrescentarCondominiosAoGestor(email: string, condominios: Types.ObjectId[]) {
  const resultado = await User.updateOne(
    { email, perfil: 'GESTOR' },
    { $addToSet: { condominios: { $each: condominios } } },
    { timestamps: false },
  );
  return resultado.modifiedCount === 1;
}

/** Troca a senha e registra o instante, que revoga os tokens de sessão emitidos antes dele. */
export async function atualizarSenha(id: Types.ObjectId, senhaHash: string, agora: Date) {
  const resultado = await User.updateOne({ _id: id }, { $set: { senhaHash, senhaAlteradaEm: agora } });
  return resultado.matchedCount === 1;
}
