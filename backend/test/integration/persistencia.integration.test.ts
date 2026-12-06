import { Types } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { User } from '../../src/features/identidade/user.model.js';
import { buscarUsuarioPorEmail } from '../../src/features/identidade/user.repository.js';
import { Ocorrencia } from '../../src/shared/ocorrencias/ocorrencia.model.js';
import { conectarBancoDeTeste } from './mongo-test.js';

describe('Persistência no MongoDB', () => {
  let encerrarBanco: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await Promise.all([User.init(), Ocorrencia.init()]);
  });

  afterAll(async () => {
    await encerrarBanco?.();
  });

  it('normaliza o e-mail e impede duplicidade pelo índice único', async () => {
    const usuario = await User.create({
      nome: 'Ana Silva',
      email: ' ANA@EXAMPLE.COM ',
      senhaHash: 'hash-de-teste',
    });

    const resultado = await buscarUsuarioPorEmail(' Ana@Example.com ');
    expect(resultado?.id).toBe(usuario.id);
    expect(resultado?.email).toBe('ana@example.com');
    expect(resultado?.senhaHash).toBeUndefined();

    await expect(User.create({
      nome: 'Outra conta',
      email: 'ana@example.com',
      senhaHash: 'outro-hash-de-teste',
    })).rejects.toMatchObject({ code: 11000 });
  });

  it('persiste uma ocorrência com os valores iniciais do modelo', async () => {
    const solicitante = await User.create({
      nome: 'Bruna Lima',
      email: 'bruna@example.com',
      senhaHash: 'hash-de-teste',
    });
    const ocorrencia = await Ocorrencia.create({
      titulo: 'Lâmpada apagada',
      descricao: 'A entrada está sem iluminação.',
      categoria: 'Iluminação',
      localizacao: 'Bloco A',
      imagem: 'foto-de-teste',
      solicitante: solicitante._id,
      condominioId: new Types.ObjectId(),
    });

    const resultado = await Ocorrencia.findById(ocorrencia._id).orFail();
    expect(resultado.solicitante.equals(solicitante._id)).toBe(true);
    expect(resultado.status).toBe('ABERTA');
    expect(resultado.prioridade).toBe('MEDIA');
    expect(resultado.historico).toHaveLength(0);
  });

  it('exige o condomínio da ocorrência, que filtra toda consulta', async () => {
    await expect(Ocorrencia.create({
      titulo: 'Sem condomínio',
      descricao: 'Não deve ser gravada.',
      categoria: 'Limpeza',
      localizacao: 'Bloco A',
      imagem: 'foto-de-teste',
      solicitante: new Types.ObjectId(),
    })).rejects.toMatchObject({ name: 'ValidationError' });
  });
});
