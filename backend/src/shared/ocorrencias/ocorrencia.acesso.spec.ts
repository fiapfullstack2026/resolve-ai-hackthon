import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { filtroDaOcorrenciaVisivel, filtroDeVisibilidade } from './ocorrencia.acesso.js';

const AURORA = new Types.ObjectId();
const BELA_VISTA = new Types.ObjectId();
const ID_USUARIO = new Types.ObjectId();

describe('filtroDeVisibilidade', () => {
  it('limita o SOLICITANTE às ocorrências que ele abriu, no próprio condomínio', () => {
    expect(filtroDeVisibilidade({ _id: ID_USUARIO, perfil: 'SOLICITANTE', condominioId: AURORA }))
      .toEqual({ condominioId: { $in: [AURORA] }, solicitante: ID_USUARIO });
  });

  it('dá ao GESTOR as ocorrências de todos os condomínios vinculados, de qualquer solicitante', () => {
    const filtro = filtroDeVisibilidade({ _id: ID_USUARIO, perfil: 'GESTOR', condominios: [AURORA, BELA_VISTA] });

    expect(filtro).toEqual({ condominioId: { $in: [AURORA, BELA_VISTA] } });
  });

  it.each([
    ['SOLICITANTE sem condomínio', { perfil: 'SOLICITANTE' as const }],
    ['GESTOR sem condomínios', { perfil: 'GESTOR' as const, condominios: [] }],
  ])('não encontra nada para %s', (_caso, usuario) => {
    expect(filtroDeVisibilidade({ _id: ID_USUARIO, ...usuario }).condominioId.$in).toEqual([]);
  });
});

describe('filtroDaOcorrenciaVisivel', () => {
  const ID_OCORRENCIA = '66ba0148295f73a3bbc12303';

  it('só encontra a ocorrência do SOLICITANTE se ele for o dono, no próprio condomínio', () => {
    expect(filtroDaOcorrenciaVisivel(ID_OCORRENCIA, { _id: ID_USUARIO, perfil: 'SOLICITANTE', condominioId: AURORA })).toEqual({
      _id: new Types.ObjectId(ID_OCORRENCIA),
      condominioId: { $in: [AURORA] },
      solicitante: ID_USUARIO,
    });
  });

  it('encontra a ocorrência de qualquer solicitante para o GESTOR, desde que no condomínio vinculado', () => {
    const filtro = filtroDaOcorrenciaVisivel(ID_OCORRENCIA, { _id: ID_USUARIO, perfil: 'GESTOR', condominios: [AURORA, BELA_VISTA] });

    expect(filtro).toEqual({ _id: new Types.ObjectId(ID_OCORRENCIA), condominioId: { $in: [AURORA, BELA_VISTA] } });
    expect(filtro).not.toHaveProperty('solicitante');
  });

  it('não encontra nada para quem não tem vínculo, mesmo com o id certo', () => {
    expect(filtroDaOcorrenciaVisivel(ID_OCORRENCIA, { _id: ID_USUARIO, perfil: 'GESTOR', condominios: [] }).condominioId.$in).toEqual([]);
  });
});
