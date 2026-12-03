import { type IUser, User } from './user.model.js';

export type NovoUsuario = Pick<IUser, 'nome' | 'email' | 'condominio' | 'bloco' | 'apartamento' | 'senhaHash' | 'perfil'>;

export function criarUsuario(dados: NovoUsuario) {
  return User.create(dados);
}

export function buscarUsuarioPorEmail(email: string) {
  return User.findOne({ email: email.trim().toLowerCase() }).exec();
}

/** Inclui o `senhaHash`, que o model omite por padrão. Use só para verificar credenciais. */
export function buscarCredenciaisPorEmail(email: string) {
  return User.findOne({ email: email.trim().toLowerCase() }).select('+senhaHash').exec();
}

export function buscarUsuarioPorId(id: string) {
  // Id malformado nunca existe: evita o CastError do Mongoose.
  if (!/^[0-9a-f]{24}$/i.test(id)) return Promise.resolve(null);
  return User.findById(id).exec();
}

/**
 * Cria a conta GESTOR só se o e-mail ainda não existir, em uma operação atômica (upsert com `$setOnInsert`):
 * duas execuções simultâneas não duplicam nem sobrescrevem. Retorna `true` se criou.
 */
export async function criarGestorSeAusente(dados: Pick<NovoUsuario, 'nome' | 'email' | 'senhaHash'>) {
  const agora = new Date();
  const resultado = await User.updateOne(
    { email: dados.email },
    { $setOnInsert: { ...dados, perfil: 'GESTOR', createdAt: agora, updatedAt: agora } },
    { upsert: true, timestamps: false, runValidators: true },
  );
  return resultado.upsertedCount === 1;
}
