import { model, Schema, type Types } from 'mongoose';

export interface IRedefinicaoSenha {
  usuarioId: Types.ObjectId;
  /** SHA-256 do token enviado por e-mail. O token em claro nunca é gravado. */
  tokenHash: string;
  expiraEm: Date;
}

const redefinicaoSchema = new Schema<IRedefinicaoSenha>({
  usuarioId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  // Índice TTL: o MongoDB apaga o documento depois da expiração. A checagem na consulta não depende dele.
  expiraEm: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const RedefinicaoSenha = model<IRedefinicaoSenha>('RedefinicaoSenha', redefinicaoSchema);
