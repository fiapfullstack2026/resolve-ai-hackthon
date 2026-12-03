import { model, Schema } from 'mongoose';

export const PERFIS = ['SOLICITANTE', 'GESTOR'] as const;
export type Perfil = (typeof PERFIS)[number];

export interface IUser {
  nome: string;
  email: string;
  /** Unidade do SOLICITANTE. Contas GESTOR não têm. */
  condominio?: string;
  bloco?: string;
  apartamento?: string;
  senhaHash: string;
  perfil: Perfil;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    nome: { type: String, trim: true, required: true },
    email: { type: String, trim: true, lowercase: true, required: true, unique: true },
    condominio: { type: String, trim: true },
    bloco: { type: String, trim: true },
    apartamento: { type: String, trim: true },
    senhaHash: { type: String, required: true, select: false },
    perfil: { type: String, enum: PERFIS, required: true, default: 'SOLICITANTE' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, data) {
        const { _id, senhaHash, __v, ...usuario } = data;
        return { id: String(_id), ...usuario };
      },
    },
  },
);

export const User = model<IUser>('User', userSchema);
