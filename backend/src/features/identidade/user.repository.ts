import { type IUser, User } from './user.model.js';

export type NovoUsuario = Pick<IUser, 'nome' | 'email' | 'bloco' | 'apartamento' | 'senhaHash' | 'perfil'>;

export function criarUsuario(dados: NovoUsuario) {
  return User.create(dados);
}

export function buscarUsuarioPorEmail(email: string) {
  return User.findOne({ email: email.trim().toLowerCase() }).exec();
}
