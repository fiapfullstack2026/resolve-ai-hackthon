import { buscarCondominioPorNome, criarCondominio, trocarConvite } from './condominio.repository.js';
import { gerarConvite, hashConvite } from './convite.js';

/**
 * - `criado`: o condomínio não existia; `codigo` é o convite, que só existe agora.
 * - `convite-rotacionado`: o convite anterior foi invalidado; `codigo` é o novo.
 * - `preservado`: o condomínio já existe e nada mudou; o convite atual não é recuperável (só o hash é guardado).
 */
export type ResultadoDoCondominio =
  | { resultado: 'criado' | 'convite-rotacionado'; codigo: string }
  | { resultado: 'preservado' };

/** Provisiona um condomínio e seu convite. Só o hash do convite é gravado. */
export async function provisionarCondominio({ nome, rotacionar }: { nome: string; rotacionar: boolean }): Promise<ResultadoDoCondominio> {
  const existente = await buscarCondominioPorNome(nome);
  if (existente && !rotacionar) return { resultado: 'preservado' };

  const codigo = gerarConvite();
  if (existente) {
    await trocarConvite(existente._id, hashConvite(codigo));
    return { resultado: 'convite-rotacionado', codigo };
  }
  await criarCondominio({ nome, conviteHash: hashConvite(codigo) });
  return { resultado: 'criado', codigo };
}
