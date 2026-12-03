import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { aoReceberNaoAutenticado } from '../../shared/core/api';
import { consultarSessao, type Sessao } from './identidade.api';
import { lerSessao, limparSessao, salvarSessao } from './sessao';

type Valor = {
  sessao: Sessao | null;
  /** `true` enquanto o token guardado ainda é confirmado em `GET /auth/me`. */
  verificando: boolean;
  iniciar: (sessao: Sessao) => void;
  sair: () => void;
};

const SessaoContext = createContext<Valor | null>(null);

/**
 * Mantém a sessão do app. Ao carregar, confirma o token guardado em `/auth/me` e atualiza o perfil;
 * se a API recusar o token (401), a sessão é descartada e as rotas protegidas levam ao login.
 */
export function SessaoProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao | null>(() => lerSessao());
  const [verificando, setVerificando] = useState(() => lerSessao() !== null);

  const sair = useCallback(() => {
    limparSessao();
    setSessao(null);
  }, []);

  const iniciar = useCallback((nova: Sessao) => {
    salvarSessao(nova);
    setSessao(nova);
  }, []);

  useEffect(() => aoReceberNaoAutenticado(sair), [sair]);

  useEffect(() => {
    const inicial = lerSessao();
    if (!inicial) return;
    let ativo = true;
    consultarSessao(inicial.token)
      .then((usuario) => {
        if (!ativo) return;
        const atual = { token: inicial.token, usuario };
        salvarSessao(atual);
        setSessao(atual);
      })
      // 401 já foi tratado por `sair`. Outros erros (rede, 5xx) mantêm a sessão guardada: a API decide a cada chamada.
      .catch(() => undefined)
      .finally(() => ativo && setVerificando(false));
    return () => {
      ativo = false;
    };
  }, []);

  const valor = useMemo(() => ({ sessao, verificando, iniciar, sair }), [sessao, verificando, iniciar, sair]);
  return <SessaoContext.Provider value={valor}>{children}</SessaoContext.Provider>;
}

export function useSessao() {
  const valor = useContext(SessaoContext);
  if (!valor) throw new Error('useSessao deve ser usado dentro de SessaoProvider.');
  return valor;
}
