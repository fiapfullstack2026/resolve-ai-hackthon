import { randomUUID } from 'node:crypto';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Maior imagem aceita na abertura. */
export const TAMANHO_MAXIMO_IMAGEM = 5 * 1024 * 1024;

export const TIPOS_DE_IMAGEM = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type TipoDeImagem = keyof typeof TIPOS_DE_IMAGEM;

const comeca = (conteudo: Uint8Array, bytes: number[], inicio = 0) =>
  conteudo.length >= inicio + bytes.length && bytes.every((byte, i) => conteudo[inicio + i] === byte);

/**
 * Tipo real da imagem pela assinatura dos primeiros bytes. Não confia no nome nem no Content-Type enviados pelo
 * cliente, que podem ser forjados. Devolve `null` para qualquer outro conteúdo.
 */
export function detectarTipoDeImagem(conteudo: Uint8Array): TipoDeImagem | null {
  if (comeca(conteudo, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (comeca(conteudo, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  // RIFF....WEBP
  if (comeca(conteudo, [0x52, 0x49, 0x46, 0x46]) && comeca(conteudo, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

// A referência interna é só o nome gerado pela API: um UUID com a extensão do tipo detectado.
const REFERENCIA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export interface ArmazenamentoDeImagens {
  /** Grava o arquivo e devolve a referência interna, que vai para o banco e nunca para o cliente. */
  salvar(conteudo: Buffer, tipo: TipoDeImagem): Promise<string>;
  /** Caminho absoluto do arquivo, ou `null` se a referência não tiver o formato gerado aqui ou o arquivo não existir. */
  localizar(referencia: string): Promise<string | null>;
  /** Remove o arquivo; não falha se ele já não existir. */
  remover(referencia: string): Promise<void>;
}

/** Armazenamento em disco, na pasta `UPLOAD_DIR` (volume `uploads` no Compose). */
export function criarArmazenamentoDeImagens(diretorio: string): ArmazenamentoDeImagens {
  const raiz = path.resolve(diretorio);
  // A referência é validada antes de virar caminho, então não há como escapar da pasta (`../`).
  const caminhoDe = (referencia: string) => (REFERENCIA.test(referencia) ? path.join(raiz, referencia) : null);

  return {
    async salvar(conteudo, tipo) {
      await mkdir(raiz, { recursive: true });
      const referencia = `${randomUUID()}.${TIPOS_DE_IMAGEM[tipo]}`;
      // `wx` falha em vez de sobrescrever, caso o nome já exista.
      await writeFile(path.join(raiz, referencia), conteudo, { flag: 'wx' });
      return referencia;
    },
    async localizar(referencia) {
      const caminho = caminhoDe(referencia);
      if (!caminho) return null;
      const arquivo = await stat(caminho).catch(() => null);
      return arquivo?.isFile() ? caminho : null;
    },
    async remover(referencia) {
      const caminho = caminhoDe(referencia);
      if (caminho) await rm(caminho, { force: true });
    },
  };
}
