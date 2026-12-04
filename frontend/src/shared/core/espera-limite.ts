import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './api';

/** Espera usada quando a API responde 429 sem `Retry-After` legível. */
export const ESPERA_PADRAO_SEGUNDOS = 60;

export const ehLimiteExcedido = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.status === 429;

/** 45 → "45 s"; 125 → "2 min 5 s"; 900 → "15 min". */
export function formatarEspera(segundos: number) {
  const total = Math.max(1, Math.ceil(segundos));
  const minutos = Math.floor(total / 60);
  const resto = total % 60;
  if (minutos === 0) return `${resto} s`;
  return resto === 0 ? `${minutos} min` : `${minutos} min ${resto} s`;
}

/**
 * Contagem regressiva do bloqueio por excesso de tentativas. `restante` é 0 quando não há bloqueio.
 * `iniciar` recebe o `Retry-After` da resposta 429.
 */
export function useEsperaDeLimite() {
  const [fim, setFim] = useState<number | null>(null);
  const [restante, setRestante] = useState(0);

  useEffect(() => {
    if (fim === null) return undefined;
    const atualizar = () => {
      const segundos = Math.ceil((fim - Date.now()) / 1000);
      if (segundos <= 0) {
        setFim(null);
        setRestante(0);
      } else {
        setRestante(segundos);
      }
    };
    atualizar();
    const id = setInterval(atualizar, 1000);
    return () => clearInterval(id);
  }, [fim]);

  const iniciar = useCallback((retryAfter?: number) => {
    const segundos = retryAfter && retryAfter > 0 ? retryAfter : ESPERA_PADRAO_SEGUNDOS;
    setFim(Date.now() + segundos * 1000);
    setRestante(segundos);
  }, []);

  return { restante, iniciar };
}
