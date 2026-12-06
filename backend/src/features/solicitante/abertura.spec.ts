import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { novaOcorrencia } from './abertura.js';

const DONO = { solicitante: new Types.ObjectId(), condominioId: new Types.ObjectId() };
const ENTRADA = {
  titulo: 'Lâmpada apagada',
  descricao: 'A luminária da entrada está apagada.',
  categoria: 'Iluminação',
  localizacao: 'Bloco A, entrada',
};

describe('novaOcorrencia', () => {
  it('começa ABERTA, com prioridade MEDIA, sem responsável e com histórico vazio', () => {
    expect(novaOcorrencia(ENTRADA, DONO, 'ref.jpg')).toMatchObject({
      status: 'ABERTA',
      prioridade: 'MEDIA',
      responsavel: null,
      solucao: null,
      avaliacao: null,
      comentarios: [],
      historico: [],
    });
  });

  it('usa os campos informados, o solicitante e o condomínio da sessão e a referência interna da imagem', () => {
    expect(novaOcorrencia(ENTRADA, DONO, 'ref.jpg')).toMatchObject({
      ...ENTRADA,
      imagem: 'ref.jpg',
      solicitante: DONO.solicitante,
      condominioId: DONO.condominioId,
    });
  });
});
