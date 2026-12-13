import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UsuarioDaSessao } from '../core/auth.js';
import { buscarOcorrenciaVisivel, listarOcorrenciasVisiveis } from './ocorrencia.repository.js';

const AURORA = new Types.ObjectId();
const DONO = new Types.ObjectId();
const ID_OCORRENCIA = '66ba0148295f73a3bbc12303';

const solicitante = { _id: DONO, perfil: 'SOLICITANTE', condominioId: AURORA } as unknown as UsuarioDaSessao;
const gestor = { _id: new Types.ObjectId(), perfil: 'GESTOR', condominios: [AURORA] } as unknown as UsuarioDaSessao;

const { find, findOne, countDocuments } = vi.hoisted(() => ({ find: vi.fn(), findOne: vi.fn(), countDocuments: vi.fn() }));

vi.mock('./ocorrencia.model.js', () => ({
  Ocorrencia: { find, findOne, countDocuments },
}));

/** Encadeamento `find().sort().skip().limit().lean().exec()` do Mongoose, com cada etapa observável. */
function consultaDeLista(resultado: unknown[]) {
  const consulta = {
    sort: vi.fn(() => consulta),
    skip: vi.fn(() => consulta),
    limit: vi.fn(() => consulta),
    lean: vi.fn(() => consulta),
    exec: vi.fn().mockResolvedValue(resultado),
  };
  find.mockReturnValue(consulta);
  return consulta;
}

describe('listarOcorrenciasVisiveis', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    countDocuments.mockReturnValue({ exec: vi.fn().mockResolvedValue(7) });
  });

  it('limita o SOLICITANTE às próprias ocorrências, das mais recentes para as mais antigas, e pula as páginas anteriores', async () => {
    const itens = [{ _id: new Types.ObjectId() }];
    const consulta = consultaDeLista(itens);

    await expect(listarOcorrenciasVisiveis(solicitante, { page: 3, limit: 2 })).resolves.toEqual({ items: itens, total: 7 });

    const filtro = { condominioId: { $in: [AURORA] }, solicitante: DONO };
    expect(find).toHaveBeenCalledWith(filtro);
    expect(countDocuments).toHaveBeenCalledWith(filtro);
    expect(consulta.sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
    expect(consulta.skip).toHaveBeenCalledWith(4);
    expect(consulta.limit).toHaveBeenCalledWith(2);
  });

  it('não consulta a página quando o deslocamento é absurdo, mas devolve o total', async () => {
    consultaDeLista([]);

    await expect(listarOcorrenciasVisiveis(solicitante, { page: 1e20, limit: 20 })).resolves.toEqual({ items: [], total: 7 });
    expect(find).not.toHaveBeenCalled();
  });
});

describe('buscarOcorrenciaVisivel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  function consultaDeDetalhe(resultado: unknown) {
    const exec = vi.fn().mockResolvedValue(resultado);
    findOne.mockReturnValue({ lean: vi.fn().mockReturnValue({ exec }) });
  }

  it('busca pelo id dentro das ocorrências do dono quando quem pede é SOLICITANTE', async () => {
    const ocorrencia = { _id: new Types.ObjectId(ID_OCORRENCIA) };
    consultaDeDetalhe(ocorrencia);

    await expect(buscarOcorrenciaVisivel(ID_OCORRENCIA, solicitante)).resolves.toBe(ocorrencia);
    expect(findOne).toHaveBeenCalledWith({
      _id: new Types.ObjectId(ID_OCORRENCIA), condominioId: { $in: [AURORA] }, solicitante: DONO,
    });
  });

  it('busca pelo id em todo o condomínio vinculado quando quem pede é GESTOR', async () => {
    consultaDeDetalhe(null);

    await expect(buscarOcorrenciaVisivel(ID_OCORRENCIA, gestor)).resolves.toBeNull();
    expect(findOne).toHaveBeenCalledWith({ _id: new Types.ObjectId(ID_OCORRENCIA), condominioId: { $in: [AURORA] } });
  });
});
