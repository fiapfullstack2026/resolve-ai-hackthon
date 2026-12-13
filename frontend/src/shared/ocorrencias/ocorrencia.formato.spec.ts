import { describe, expect, it } from 'vitest';
import { autorDoComentario, codigoDaOcorrencia, linhaDoTempo } from './ocorrencia.formato';
import type { Ocorrencia } from './ocorrencia.types';

const SOLICITANTE = '66ba0148295f73a3bbc12301';
const GESTOR = '66ba0148295f73a3bbc12302';

// Horários ao meio-dia UTC: o dia não muda em nenhum fuso do Brasil.
const base: Ocorrencia = {
  id: '66ba0148295f73a3bbc12303',
  titulo: 'Vazamento no corredor',
  descricao: 'Água escorrendo do teto.',
  categoria: 'Vazamentos',
  localizacao: 'Bloco B',
  imagemUrl: '/api/v1/ocorrencias/66ba0148295f73a3bbc12303/imagem',
  prioridade: 'ALTA',
  status: 'ABERTA',
  solicitante: SOLICITANTE,
  responsavel: null,
  createdAt: '2026-11-24T12:00:00.000Z',
  updatedAt: '2026-11-24T12:00:00.000Z',
  solucao: null,
  avaliacao: null,
  comentarios: [],
  historico: [],
};

const emAtendimento: Ocorrencia = {
  ...base,
  status: 'EM_ATENDIMENTO',
  historico: [
    { statusAnterior: 'ABERTA', novoStatus: 'EM_ANALISE', dataHora: '2026-11-24T13:00:00.000Z', usuarioResponsavel: GESTOR, observacao: 'Vistoria agendada' },
    { statusAnterior: 'EM_ANALISE', novoStatus: 'EM_ATENDIMENTO', dataHora: '2026-11-25T12:00:00.000Z', usuarioResponsavel: GESTOR, observacao: 'Equipe acionada' },
  ],
};

const HORA = '\\d{2}:\\d{2}';

describe('codigoDaOcorrencia', () => {
  it('usa os 6 últimos caracteres do id, como a tabela do gestor', () => {
    expect(codigoDaOcorrencia(base.id)).toBe('#c12303');
  });
});

describe('linhaDoTempo', () => {
  it('no detalhe, mostra a abertura, cada transição com a observação e as etapas pendentes', () => {
    const itens = linhaDoTempo(emAtendimento, { usuarioId: SOLICITANTE });

    expect(itens.map(({ titulo, pendente, nota }) => ({ titulo, pendente, nota }))).toEqual([
      { titulo: 'Aberta', pendente: false, nota: 'Registro inicial' },
      { titulo: 'Aberta → Em análise', pendente: false, nota: 'Vistoria agendada' },
      { titulo: 'Em análise → Em atendimento', pendente: false, nota: 'Equipe acionada' },
      { titulo: 'Resolvida', pendente: true, nota: undefined },
      { titulo: 'Sua avaliação', pendente: true, nota: undefined },
    ]);
    expect(itens[0].meta).toMatch(new RegExp(`^24/11, ${HORA} · por você$`));
    expect(itens[1].meta).toMatch(new RegExp(`^24/11, ${HORA} · pela gestão$`));
    expect(itens[3].meta).toBe('Próxima etapa');
    expect(itens[4].meta).toBe('Depois da resolução');
  });

  it('na lista, resume cada etapa pelo novo status, sem observações', () => {
    const itens = linhaDoTempo(emAtendimento, { usuarioId: SOLICITANTE, resumida: true });

    expect(itens.map((item) => item.titulo)).toEqual(['Aberta', 'Em análise', 'Em atendimento', 'Resolvida', 'Sua avaliação']);
    expect(itens.every((item) => item.nota === undefined)).toBe(true);
  });

  it('para uma ocorrência recém-aberta, lista todas as etapas do fluxo principal como pendentes, sem passar de 5 itens', () => {
    const itens = linhaDoTempo(base, { usuarioId: SOLICITANTE });

    expect(itens.map(({ titulo, meta, pendente }) => [titulo, pendente, pendente ? meta : ''])).toEqual([
      ['Aberta', false, ''],
      ['Em análise', true, 'Próxima etapa'],
      ['Em atendimento', true, 'Etapa seguinte'],
      ['Resolvida', true, 'Etapa seguinte'],
      ['Sua avaliação', true, 'Depois da resolução'],
    ]);
  });

  it('não mostra etapas seguintes depois de cancelada', () => {
    const cancelada: Ocorrencia = {
      ...base,
      status: 'CANCELADA',
      historico: [{ statusAnterior: 'ABERTA', novoStatus: 'CANCELADA', dataHora: '2026-11-25T12:00:00.000Z', usuarioResponsavel: GESTOR, observacao: 'Duplicada' }],
    };

    expect(linhaDoTempo(cancelada).map((item) => item.titulo)).toEqual(['Aberta', 'Aberta → Cancelada']);
  });

  it('depois de resolvida, mostra a avaliação feita ou a aguarda', () => {
    const resolvida: Ocorrencia = { ...emAtendimento, status: 'RESOLVIDA', solucao: 'Cano trocado.' };

    expect(linhaDoTempo(resolvida, { usuarioId: SOLICITANTE }).at(-1)).toEqual({
      titulo: 'Sua avaliação', meta: 'Aguardando avaliação', pendente: true,
    });
    expect(linhaDoTempo({ ...resolvida, avaliacao: { nota: 5, comentario: 'Rápido!' } }, { usuarioId: SOLICITANTE }).at(-1)).toEqual({
      titulo: 'Sua avaliação', meta: 'Nota 5 de 5', nota: 'Rápido!', pendente: false,
    });
  });

  it('para o gestor, identifica o solicitante pelo papel e as próprias ações como dele', () => {
    const itens = linhaDoTempo(emAtendimento, { usuarioId: GESTOR });

    expect(itens[0].meta).toMatch(/· pelo solicitante$/);
    expect(itens[1].meta).toMatch(/· por você$/);
    expect(itens.at(-1)?.titulo).toBe('Avaliação do solicitante');
  });
});

describe('autorDoComentario', () => {
  it.each([
    [SOLICITANTE, SOLICITANTE, 'Você'],
    [GESTOR, SOLICITANTE, 'Gestão'],
    [SOLICITANTE, GESTOR, 'Solicitante'],
    [GESTOR, GESTOR, 'Você'],
  ])('autor %s visto por %s é "%s"', (autor, usuarioId, esperado) => {
    expect(autorDoComentario(autor, base, usuarioId)).toBe(esperado);
  });
});
