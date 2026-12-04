import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';
import { ehLimiteExcedido, ESPERA_PADRAO_SEGUNDOS, formatarEspera, useEsperaDeLimite } from './espera-limite';

describe('formatarEspera', () => {
  it.each([
    [1, '1 s'], [45, '45 s'], [60, '1 min'], [125, '2 min 5 s'], [900, '15 min'], [0, '1 s'], [44.2, '45 s'],
  ])('%s segundos vira "%s"', (segundos, texto) => {
    expect(formatarEspera(segundos)).toBe(texto);
  });
});

describe('ehLimiteExcedido', () => {
  it('reconhece só o 429 da API', () => {
    expect(ehLimiteExcedido(new ApiError(429, 'LIMITE_EXCEDIDO', 'x'))).toBe(true);
    expect(ehLimiteExcedido(new ApiError(401, 'NAO_AUTENTICADO', 'x'))).toBe(false);
    expect(ehLimiteExcedido(new Error('429'))).toBe(false);
  });
});

describe('useEsperaDeLimite', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('começa sem espera', () => {
    const { result } = renderHook(() => useEsperaDeLimite());

    expect(result.current.restante).toBe(0);
  });

  it('conta regressivamente até zerar', () => {
    const { result } = renderHook(() => useEsperaDeLimite());

    act(() => result.current.iniciar(3));
    expect(result.current.restante).toBe(3);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current.restante).toBe(2);
    act(() => { vi.advanceTimersByTime(2000); });
    expect(result.current.restante).toBe(0);
  });

  it('usa a espera padrão quando a API não informa o tempo', () => {
    const { result } = renderHook(() => useEsperaDeLimite());

    act(() => result.current.iniciar(undefined));

    expect(result.current.restante).toBe(ESPERA_PADRAO_SEGUNDOS);
  });

  it('reinicia a contagem com um novo 429', () => {
    const { result } = renderHook(() => useEsperaDeLimite());
    act(() => result.current.iniciar(10));
    act(() => { vi.advanceTimersByTime(4000); });

    act(() => result.current.iniciar(30));

    expect(result.current.restante).toBe(30);
  });
});
