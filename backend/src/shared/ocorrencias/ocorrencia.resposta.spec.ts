import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import type { OcorrenciaLida } from './ocorrencia.repository.js';
import { paraOcorrencia } from './ocorrencia.resposta.js';

const ocorrencia: OcorrenciaLida = {
  _id: new Types.ObjectId('66ba0148295f73a3bbc12303'),
  titulo: 'Lâmpada apagada',
  descricao: 'A luminária da entrada está apagada.',
  categoria: 'Iluminação',
  localizacao: 'Bloco A, entrada',
  imagem: '0b4d7f2c-1a2b-4c3d-8e9f-0a1b2c3d4e5f.jpg',
  prioridade: 'MEDIA',
  status: 'ABERTA',
  solicitante: new Types.ObjectId('66ba0148295f73a3bbc12301'),
  condominioId: new Types.ObjectId(),
  responsavel: null,
  solucao: null,
  avaliacao: null,
  comentarios: [],
  historico: [],
  createdAt: new Date('2026-11-26T17:00:00.000Z'),
  updatedAt: new Date('2026-11-26T17:00:00.000Z'),
};

describe('paraOcorrencia', () => {
  it('segue o schema Ocorrencia, com a URL autorizada da imagem', () => {
    expect(paraOcorrencia(ocorrencia)).toEqual({
      id: '66ba0148295f73a3bbc12303',
      titulo: 'Lâmpada apagada',
      descricao: 'A luminária da entrada está apagada.',
      categoria: 'Iluminação',
      localizacao: 'Bloco A, entrada',
      imagemUrl: '/api/v1/ocorrencias/66ba0148295f73a3bbc12303/imagem',
      prioridade: 'MEDIA',
      status: 'ABERTA',
      solicitante: '66ba0148295f73a3bbc12301',
      responsavel: null,
      createdAt: '2026-11-26T17:00:00.000Z',
      updatedAt: '2026-11-26T17:00:00.000Z',
      solucao: null,
      avaliacao: null,
      comentarios: [],
      historico: [],
    });
  });

  it('não expõe a referência interna da imagem nem o condomínio', () => {
    const resposta = JSON.stringify(paraOcorrencia(ocorrencia));

    expect(resposta).not.toContain(ocorrencia.imagem);
    expect(resposta).not.toContain('condominioId');
  });
});
