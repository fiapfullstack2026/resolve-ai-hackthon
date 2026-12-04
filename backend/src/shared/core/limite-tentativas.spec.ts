import { describe, expect, it } from 'vitest';
import { HttpError } from './http-errors.js';
import { consumirTodas, criarLimitador } from './limite-tentativas.js';

function relogio(inicio = 1_000_000) {
  let agora = inicio;
  return { agora: () => agora, avancar: (ms: number) => { agora += ms; } };
}

describe('criarLimitador', () => {
  it('permite até o máximo e bloqueia a próxima, informando a espera', () => {
    const tempo = relogio();
    const limitador = criarLimitador({ max: 3, janelaMs: 60_000 }, tempo.agora);

    expect(limitador.consumir('a')).toEqual({ permitido: true });
    expect(limitador.consumir('a')).toEqual({ permitido: true });
    expect(limitador.consumir('a')).toEqual({ permitido: true });
    tempo.avancar(10_000);
    expect(limitador.consumir('a')).toEqual({ permitido: false, esperaMs: 50_000 });
  });

  it('não prolonga o bloqueio com tentativas bloqueadas', () => {
    const tempo = relogio();
    const limitador = criarLimitador({ max: 1, janelaMs: 60_000 }, tempo.agora);
    limitador.consumir('a');

    tempo.avancar(30_000);
    limitador.consumir('a');
    tempo.avancar(30_000);

    expect(limitador.consumir('a')).toEqual({ permitido: true });
  });

  it('libera depois da janela e começa a contar de novo', () => {
    const tempo = relogio();
    const limitador = criarLimitador({ max: 1, janelaMs: 60_000 }, tempo.agora);
    limitador.consumir('a');
    expect(limitador.consumir('a').permitido).toBe(false);

    tempo.avancar(60_000);

    expect(limitador.consumir('a')).toEqual({ permitido: true });
    expect(limitador.consumir('a').permitido).toBe(false);
  });

  it('conta cada chave separadamente', () => {
    const limitador = criarLimitador({ max: 1, janelaMs: 60_000 });
    limitador.consumir('a');

    expect(limitador.consumir('a').permitido).toBe(false);
    expect(limitador.consumir('b').permitido).toBe(true);
  });

  it('limpar zera a chave e devolver desfaz uma tentativa', () => {
    const limitador = criarLimitador({ max: 2, janelaMs: 60_000 });
    limitador.consumir('a');
    limitador.consumir('a');
    limitador.limpar('a');
    expect(limitador.consumir('a').permitido).toBe(true);

    limitador.consumir('b');
    limitador.consumir('b');
    limitador.devolver('b');
    expect(limitador.consumir('b').permitido).toBe(true);
    expect(limitador.consumir('b').permitido).toBe(false);
  });

  it('devolver em chave inexistente não faz nada', () => {
    const limitador = criarLimitador({ max: 1, janelaMs: 60_000 });
    limitador.devolver('nunca-vista');

    expect(limitador.consumir('nunca-vista').permitido).toBe(true);
    expect(limitador.consumir('nunca-vista').permitido).toBe(false);
  });

  it('limita a quantidade de chaves guardadas, descartando a mais antiga', () => {
    const limitador = criarLimitador({ max: 1, janelaMs: 60_000 });
    limitador.consumir('primeira');
    for (let i = 0; i < 10_000; i += 1) limitador.consumir(`chave-${i}`);

    // A chave mais antiga foi descartada para caber as novas.
    expect(limitador.consumir('primeira').permitido).toBe(true);
    // As recentes continuam contadas.
    expect(limitador.consumir('chave-9999').permitido).toBe(false);
  });

  it('prefere descartar chaves expiradas a chaves ativas quando o teto é atingido', () => {
    const tempo = relogio();
    const limitador = criarLimitador({ max: 1, janelaMs: 60_000 }, tempo.agora);
    for (let i = 0; i < 9_999; i += 1) limitador.consumir(`velha-${i}`);
    tempo.avancar(30_000);
    limitador.consumir('ativa');
    tempo.avancar(30_000);

    limitador.consumir('nova');

    expect(limitador.consumir('ativa').permitido).toBe(false);
  });
});

describe('consumirTodas', () => {
  it('consome todas as chaves quando nenhuma está no limite', () => {
    const a = criarLimitador({ max: 1, janelaMs: 60_000 });
    const b = criarLimitador({ max: 1, janelaMs: 60_000 });

    consumirTodas([{ limitador: a, chave: 'x' }, { limitador: b, chave: 'y' }]);

    expect(a.consumir('x').permitido).toBe(false);
    expect(b.consumir('y').permitido).toBe(false);
  });

  it('lança 429 com Retry-After e devolve as tentativas já consumidas', () => {
    const tempo = relogio();
    const a = criarLimitador({ max: 1, janelaMs: 60_000 }, tempo.agora);
    const b = criarLimitador({ max: 1, janelaMs: 90_000 }, tempo.agora);
    b.consumir('y');
    tempo.avancar(1_500);

    let erro: unknown;
    try {
      consumirTodas([{ limitador: a, chave: 'x' }, { limitador: b, chave: 'y' }]);
    } catch (e) {
      erro = e;
    }

    expect(erro).toBeInstanceOf(HttpError);
    expect(erro).toMatchObject({ status: 429, codigo: 'LIMITE_EXCEDIDO', retryAfter: 89 });
    // O consumo de `a` foi desfeito: a próxima tentativa nela ainda é permitida.
    expect(a.consumir('x').permitido).toBe(true);
  });
});
