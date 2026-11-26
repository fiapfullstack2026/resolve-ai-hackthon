import { User } from './user.model.js';

export function buscarUsuarioPorEmail(email: string) {
  return User.findOne({ email: email.trim().toLowerCase() }).exec();
}
