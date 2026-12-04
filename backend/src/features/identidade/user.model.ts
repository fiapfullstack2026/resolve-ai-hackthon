import { model, Schema, type Types } from 'mongoose';

export const PERFIS = ['SOLICITANTE', 'GESTOR'] as const;
export type Perfil = (typeof PERFIS)[number];

export interface IUser {
  nome: string;
  email: string;
  /** Condomínio do SOLICITANTE (1:1). Definido pelo convite no cadastro; nunca vem do cliente. */
  condominioId?: Types.ObjectId;
  /** Condomínios do GESTOR (1:n). Definidos só pelo seed. */
  condominios?: Types.ObjectId[];
  /** Unidade do SOLICITANTE. Contas GESTOR não têm. */
  bloco?: string;
  apartamento?: string;
  senhaHash: string;
  /** Última troca de senha por redefinição. Tokens de sessão emitidos antes dela deixam de valer. */
  senhaAlteradaEm?: Date;
  perfil: Perfil;
  createdAt: Date;
  updatedAt: Date;
}

type Resumo = { _id?: unknown; id?: unknown; nome?: string };

/** Formato `CondominioResumo` do OpenAPI. Espera o condomínio já populado. */
const resumo = (condominio: Resumo) => ({ id: String(condominio.id ?? condominio._id), nome: condominio.nome });

const userSchema = new Schema<IUser>(
  {
    nome: { type: String, trim: true, required: true },
    email: { type: String, trim: true, lowercase: true, required: true, unique: true },
    condominioId: { type: Schema.Types.ObjectId, ref: 'Condominio', index: true },
    condominios: { type: [{ type: Schema.Types.ObjectId, ref: 'Condominio' }], default: undefined },
    bloco: { type: String, trim: true },
    apartamento: { type: String, trim: true },
    senhaHash: { type: String, required: true, select: false },
    senhaAlteradaEm: { type: Date },
    perfil: { type: String, enum: PERFIS, required: true, default: 'SOLICITANTE' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, data) {
        const { _id, senhaHash, senhaAlteradaEm, __v, condominioId, condominios, ...usuario } = data;
        return {
          id: String(_id),
          ...usuario,
          ...(condominioId && { condominio: resumo(condominioId) }),
          ...(condominios?.length && { condominios: condominios.map(resumo) }),
        };
      },
    },
  },
);

export const User = model<IUser>('User', userSchema);
