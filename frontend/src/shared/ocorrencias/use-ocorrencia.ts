import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../core/api';
import { obterOcorrencia } from './ocorrencias.api';
import type { Ocorrencia } from './ocorrencia.types';

type Estado =
  | { situacao: 'carregando' }
  | { situacao: 'pronta'; ocorrencia: Ocorrencia }
  | { situacao: 'nao-encontrada' }
  | { situacao: 'erro'; mensagem: string };

/**
 * Carrega o detalhe de uma ocorrência (`GET /ocorrencias/{id}`) e expõe carregamento, ausência e falha.
 * 404 e 400 viram "não encontrada": a API usa o 404 também para ocorrências de outra pessoa.
 */
export function useOcorrencia(token: string | undefined, id: string | undefined) {
  const [estado, setEstado] = useState<Estado>({ situacao: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!token || !id) return;
    let ativo = true;
    setEstado({ situacao: 'carregando' });
    obterOcorrencia(token, id)
      .then((ocorrencia) => ativo && setEstado({ situacao: 'pronta', ocorrencia }))
      .catch((error: unknown) => {
        if (!ativo) return;
        if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
          setEstado({ situacao: 'nao-encontrada' });
        } else {
          setEstado({
            situacao: 'erro',
            mensagem: error instanceof ApiError ? error.message : 'Não foi possível carregar a ocorrência.',
          });
        }
      });
    return () => {
      ativo = false;
    };
  }, [token, id, tentativa]);

  const tentarNovamente = useCallback(() => setTentativa((valor) => valor + 1), []);
  return { estado, tentarNovamente };
}
