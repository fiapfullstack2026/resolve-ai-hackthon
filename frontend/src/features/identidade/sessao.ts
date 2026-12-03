import type { Sessao } from './identidade.api';

const CHAVE = 'resolve-ai.sessao';

/** Guarda a sessão emitida pelo login. A API continua decidindo se o token vale (#3). */
export function salvarSessao(sessao: Sessao) {
  localStorage.setItem(CHAVE, JSON.stringify(sessao));
}

/** Retorna a sessão guardada ou `null` se não houver, ou se o conteúdo estiver corrompido. */
export function lerSessao(): Sessao | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const sessao = JSON.parse(bruto) as Partial<Sessao> | null;
    return sessao?.token && sessao.usuario?.perfil ? (sessao as Sessao) : null;
  } catch {
    return null;
  }
}

export function limparSessao() {
  localStorage.removeItem(CHAVE);
}
