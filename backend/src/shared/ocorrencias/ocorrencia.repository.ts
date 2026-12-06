import { Types } from 'mongoose';
import type { UsuarioDaSessao } from '../core/auth.js';
import { filtroDeVisibilidade } from './ocorrencia.acesso.js';
import { type IOcorrencia, Ocorrencia } from './ocorrencia.model.js';

/** Ocorrência como objeto simples, com o `_id`. */
export type OcorrenciaLida = IOcorrencia & { _id: Types.ObjectId };

/** Grava a ocorrência e devolve o documento criado, com os defaults e as datas do servidor. */
export async function criarOcorrencia(dados: Omit<IOcorrencia, 'createdAt' | 'updatedAt'>) {
  return (await Ocorrencia.create(dados)).toObject<OcorrenciaLida>();
}

/**
 * Referência interna da imagem de uma ocorrência visível para o usuário da sessão (dono ou gestor do condomínio),
 * ou `null` se ela não existe ou está fora da visibilidade dele.
 */
export async function buscarImagemVisivel(id: string, usuario: UsuarioDaSessao) {
  const filtro = { ...filtroDeVisibilidade(usuario), _id: new Types.ObjectId(id) };
  const ocorrencia = await Ocorrencia.findOne(filtro).select('+imagem').lean<Pick<IOcorrencia, 'imagem'>>().exec();
  return ocorrencia?.imagem ?? null;
}
