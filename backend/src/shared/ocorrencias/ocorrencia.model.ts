import { model, Schema } from 'mongoose';
import type { Types } from 'mongoose';

export const STATUS = ['ABERTA', 'EM_ANALISE', 'EM_ATENDIMENTO', 'RESOLVIDA', 'CANCELADA'] as const;
export const PRIORIDADES = ['BAIXA', 'MEDIA', 'ALTA'] as const;

export type StatusOcorrencia = (typeof STATUS)[number];
export type Prioridade = (typeof PRIORIDADES)[number];

export const TRANSICOES_PERMITIDAS: Readonly<Record<StatusOcorrencia, readonly StatusOcorrencia[]>> = {
  ABERTA: ['EM_ANALISE', 'CANCELADA'],
  EM_ANALISE: ['EM_ATENDIMENTO', 'CANCELADA'],
  EM_ATENDIMENTO: ['RESOLVIDA', 'CANCELADA'],
  RESOLVIDA: [],
  CANCELADA: [],
};

export interface IComentario {
  _id?: Types.ObjectId;
  texto: string;
  autor: Types.ObjectId;
  dataHora: Date;
}

export interface ITransicaoStatus {
  statusAnterior: StatusOcorrencia;
  novoStatus: StatusOcorrencia;
  dataHora: Date;
  usuarioResponsavel: Types.ObjectId;
  observacao: string;
}

export interface IAvaliacao {
  nota: number;
  comentario?: string;
}

export interface IOcorrencia {
  titulo: string;
  descricao: string;
  categoria: string;
  localizacao: string;
  imagem: string;
  prioridade: Prioridade;
  status: StatusOcorrencia;
  solicitante: Types.ObjectId;
  /** Condomínio do solicitante na abertura, lido da sessão. Toda consulta filtra por ele (`condominiosPermitidos`). Não sai na resposta. */
  condominioId: Types.ObjectId;
  responsavel: Types.ObjectId | null;
  solucao: string | null;
  avaliacao: IAvaliacao | null;
  comentarios: IComentario[];
  historico: ITransicaoStatus[];
  createdAt: Date;
  updatedAt: Date;
}

const comentarioSchema = new Schema<IComentario>({
  texto: { type: String, required: true, trim: true },
  autor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  dataHora: { type: Date, required: true, default: Date.now },
});

const historicoSchema = new Schema<ITransicaoStatus>(
  {
    statusAnterior: { type: String, enum: STATUS, required: true },
    novoStatus: { type: String, enum: STATUS, required: true },
    dataHora: { type: Date, required: true, default: Date.now },
    usuarioResponsavel: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    observacao: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const avaliacaoSchema = new Schema<IAvaliacao>(
  {
    nota: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comentario: { type: String, trim: true },
  },
  { _id: false },
);

const ocorrenciaSchema = new Schema<IOcorrencia>(
  {
    titulo: { type: String, required: true, trim: true },
    descricao: { type: String, required: true, trim: true },
    categoria: { type: String, required: true, trim: true },
    localizacao: { type: String, required: true, trim: true },
    imagem: { type: String, required: true, select: false },
    prioridade: { type: String, enum: PRIORIDADES, required: true, default: 'MEDIA' },
    status: { type: String, enum: STATUS, required: true, default: 'ABERTA' },
    solicitante: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    condominioId: { type: Schema.Types.ObjectId, ref: 'Condominio', required: true },
    responsavel: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    solucao: { type: String, trim: true, default: null },
    avaliacao: { type: avaliacaoSchema, default: null },
    comentarios: { type: [comentarioSchema], default: [] },
    historico: { type: [historicoSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, data) {
        const { imagem, ...ocorrencia } = data;
        return ocorrencia;
      },
    },
  },
);

ocorrenciaSchema.index({ solicitante: 1, createdAt: -1 });
ocorrenciaSchema.index({ condominioId: 1, createdAt: -1 });

export const Ocorrencia = model<IOcorrencia>('Ocorrencia', ocorrenciaSchema);
