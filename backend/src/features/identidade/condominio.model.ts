import { model, Schema } from 'mongoose';

export interface ICondominio {
  nome: string;
  /** SHA-256 do código de convite. O código em si nunca é guardado. */
  conviteHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const condominioSchema = new Schema<ICondominio>(
  {
    nome: { type: String, trim: true, required: true, unique: true, maxlength: 100 },
    conviteHash: { type: String, required: true, unique: true, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, data) {
        return { id: String(data._id), nome: data.nome };
      },
    },
  },
);

export const Condominio = model<ICondominio>('Condominio', condominioSchema);
