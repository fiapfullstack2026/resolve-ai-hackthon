import { Condominio } from './condominio.model.js';

export function criarCondominio(dados: { nome: string; conviteHash: string }) {
  return Condominio.create(dados);
}

export function buscarCondominioPorNome(nome: string) {
  return Condominio.findOne({ nome: nome.trim() }).exec();
}

export function buscarCondominiosPorNomes(nomes: string[]) {
  return Condominio.find({ nome: { $in: nomes } }).exec();
}

/** Resolve o condomínio a partir do hash do convite; `null` se o código é desconhecido ou foi rotacionado. */
export function buscarCondominioPorConvite(conviteHash: string) {
  return Condominio.findOne({ conviteHash }).exec();
}

/** Troca o convite. O código anterior deixa de valer imediatamente. */
export function trocarConvite(id: unknown, conviteHash: string) {
  return Condominio.updateOne({ _id: id }, { $set: { conviteHash } }).exec();
}
