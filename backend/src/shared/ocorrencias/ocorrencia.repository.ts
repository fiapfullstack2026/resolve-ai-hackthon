import type { Types } from 'mongoose';
import type { UsuarioDaSessao } from '../core/auth.js';
import { filtroDaOcorrenciaVisivel, filtroDeVisibilidade } from './ocorrencia.acesso.js';
import { type IOcorrencia, Ocorrencia } from './ocorrencia.model.js';
import { deslocamentoDaPagina } from './ocorrencia.schemas.js';

/** Ocorrência como objeto simples, com o `_id`. */
export type OcorrenciaLida = IOcorrencia & { _id: Types.ObjectId };

/** Grava a ocorrência e devolve o documento criado, com os defaults e as datas do servidor. */
export async function criarOcorrencia(dados: Omit<IOcorrencia, 'createdAt' | 'updatedAt'>) {
  return (await Ocorrencia.create(dados)).toObject<OcorrenciaLida>();
}

/**
 * Uma página das ocorrências visíveis para o usuário da sessão, das mais recentes para as mais antigas, e o total
 * sem paginação. O `_id` desempata ocorrências criadas no mesmo instante, para nenhuma repetir ou sumir entre páginas.
 */
export async function listarOcorrenciasVisiveis(usuario: UsuarioDaSessao, { page, limit }: { page: number; limit: number }) {
  const filtro = filtroDeVisibilidade(usuario);
  const deslocamento = deslocamentoDaPagina(page, limit);
  const [items, total] = await Promise.all([
    deslocamento === null
      ? Promise.resolve([])
      : Ocorrencia.find(filtro).sort({ createdAt: -1, _id: -1 }).skip(deslocamento).limit(limit).lean<OcorrenciaLida[]>().exec(),
    Ocorrencia.countDocuments(filtro).exec(),
  ]);
  return { items, total };
}

/** Ocorrência visível para o usuário da sessão (dono ou gestor do condomínio), ou `null` se não existe ou está fora da visibilidade dele. */
export function buscarOcorrenciaVisivel(id: string, usuario: UsuarioDaSessao) {
  return Ocorrencia.findOne(filtroDaOcorrenciaVisivel(id, usuario)).lean<OcorrenciaLida>().exec();
}

/**
 * Referência interna da imagem de uma ocorrência visível para o usuário da sessão (dono ou gestor do condomínio),
 * ou `null` se ela não existe ou está fora da visibilidade dele.
 */
export async function buscarImagemVisivel(id: string, usuario: UsuarioDaSessao) {
  const ocorrencia = await Ocorrencia.findOne(filtroDaOcorrenciaVisivel(id, usuario))
    .select('+imagem').lean<Pick<IOcorrencia, 'imagem'>>().exec();
  return ocorrencia?.imagem ?? null;
}
