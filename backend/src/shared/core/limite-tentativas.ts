import { HttpError } from './http-errors.js';

export interface RegraLimite {
  /** Tentativas permitidas dentro da janela. */
  max: number;
  /** Duração da janela, em milissegundos, contada a partir da primeira tentativa. */
  janelaMs: number;
}

export type ResultadoLimite = { permitido: true } | { permitido: false; esperaMs: number };

export interface Limitador {
  /** Conta uma tentativa. Quando o máximo da janela já foi atingido, não conta e informa a espera. */
  consumir(chave: string): ResultadoLimite;
  /** Desfaz uma tentativa contada, por exemplo quando o resultado mostra que ela não era suspeita. */
  devolver(chave: string): void;
  /** Zera a chave, por exemplo após um login bem-sucedido. */
  limpar(chave: string): void;
}

/** Teto de chaves guardadas, para que um atacante com muitos e-mails ou IPs não esgote a memória. */
const MAX_CHAVES = 10_000;

/**
 * Limitador de janela fixa em memória. Vale para uma única instância da API: com várias instâncias cada uma conta
 * separado e o limite efetivo sobe na mesma proporção. Passar a um armazenamento compartilhado exige só trocar esta
 * implementação, porque o resto do código usa a interface `Limitador`.
 *
 * `consumir` é síncrono, então tentativas simultâneas são contadas uma a uma antes de qualquer trabalho caro (bcrypt).
 */
export function criarLimitador({ max, janelaMs }: RegraLimite, agora: () => number = Date.now): Limitador {
  const entradas = new Map<string, { contagem: number; expiraEm: number }>();

  function varrerExpiradas(instante: number) {
    for (const [chave, entrada] of entradas) {
      if (entrada.expiraEm <= instante) entradas.delete(chave);
    }
  }

  return {
    consumir(chave) {
      const instante = agora();
      let entrada = entradas.get(chave);
      if (entrada && entrada.expiraEm <= instante) {
        entradas.delete(chave);
        entrada = undefined;
      }
      if (entrada && entrada.contagem >= max) {
        return { permitido: false, esperaMs: entrada.expiraEm - instante };
      }
      if (entrada) {
        entrada.contagem += 1;
        return { permitido: true };
      }

      if (entradas.size >= MAX_CHAVES) {
        varrerExpiradas(instante);
        // Ainda cheio: descarta a mais antiga (a primeira inserida), que é a que expira antes.
        if (entradas.size >= MAX_CHAVES) {
          const maisAntiga = entradas.keys().next();
          if (!maisAntiga.done) entradas.delete(maisAntiga.value);
        }
      }
      entradas.set(chave, { contagem: 1, expiraEm: instante + janelaMs });
      return { permitido: true };
    },

    devolver(chave) {
      const entrada = entradas.get(chave);
      if (!entrada) return;
      entrada.contagem -= 1;
      if (entrada.contagem <= 0) entradas.delete(chave);
    },

    limpar(chave) {
      entradas.delete(chave);
    },
  };
}

export const limiteExcedido = (esperaMs: number) =>
  new HttpError(
    429,
    'LIMITE_EXCEDIDO',
    'Muitas tentativas. Aguarde um pouco e tente novamente.',
    Math.max(1, Math.ceil(esperaMs / 1000)),
  );

/**
 * Consome a tentativa em todas as chaves, na ordem. Se alguma estiver no limite, devolve as já consumidas, para que
 * uma chave bloqueada não gaste a cota das outras, e lança 429 com a espera da chave bloqueada.
 */
export function consumirTodas(tentativas: ReadonlyArray<{ limitador: Limitador; chave: string }>) {
  const consumidas: typeof tentativas[number][] = [];
  for (const tentativa of tentativas) {
    const resultado = tentativa.limitador.consumir(tentativa.chave);
    if (!resultado.permitido) {
      for (const consumida of consumidas) consumida.limitador.devolver(consumida.chave);
      throw limiteExcedido(resultado.esperaMs);
    }
    consumidas.push(tentativa);
  }
}
