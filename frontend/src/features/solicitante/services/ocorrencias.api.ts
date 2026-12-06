import { apiPostFormulario } from '../../../shared/core/api';

/** Schema `Ocorrencia` do OpenAPI, como a abertura devolve. */
export type Ocorrencia = {
  id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  localizacao: string;
  imagemUrl: string;
  prioridade: 'BAIXA' | 'MEDIA' | 'ALTA';
  status: 'ABERTA' | 'EM_ANALISE' | 'EM_ATENDIMENTO' | 'RESOLVIDA' | 'CANCELADA';
  solicitante: string;
  responsavel: string | null;
  createdAt: string;
  updatedAt: string;
  solucao: string | null;
  avaliacao: { nota: number; comentario?: string } | null;
  comentarios: { id: string; texto: string; autor: string; dataHora: string }[];
  historico: {
    statusAnterior: Ocorrencia['status'];
    novoStatus: Ocorrencia['status'];
    dataHora: string;
    usuarioResponsavel: string;
    observacao: string;
  }[];
};

/** Schema `Abertura`: os campos de texto e o arquivo da imagem. */
export type Abertura = {
  titulo: string;
  descricao: string;
  categoria: string;
  localizacao: string;
  imagem: File;
};

/** `POST /ocorrencias` em multipart, com o token da sessão. */
export function abrirOcorrencia(token: string, { imagem, ...campos }: Abertura) {
  const formulario = new FormData();
  for (const [campo, valor] of Object.entries(campos)) formulario.append(campo, valor);
  formulario.append('imagem', imagem, imagem.name);
  return apiPostFormulario<Ocorrencia>('/ocorrencias', formulario, token);
}
