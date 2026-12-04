import bcrypt from 'bcrypt';
import type { z } from 'zod';
import { buscarCondominiosPorNomes } from './condominio.repository.js';
import type { contaSchema } from './identidade.schemas.js';
import { BCRYPT_CUSTO } from './identidade.service.js';
import { acrescentarCondominiosAoGestor, buscarUsuarioPorEmail, criarGestorSeAusente } from './user.repository.js';

export type ContaDoSeed = z.infer<typeof contaSchema> & { condominios: string[] };

/** Algum nome de condomínio do seed não existe. Crie antes com `seed:condominio`. */
export class CondominioInexistenteError extends Error {
  constructor(readonly nomes: string[]) {
    super(`Condomínio inexistente: ${nomes.join(', ')}`);
    this.name = 'CondominioInexistenteError';
  }
}

/**
 * - `criada`: a conta GESTOR não existia e foi criada com os condomínios informados.
 * - `vinculos-acrescentados`: a conta GESTOR já existia; só foram acrescentados condomínios novos.
 * - `preservada`: a conta GESTOR já existia com todos esses condomínios; nada mudou.
 * - `preservada-sem-perfil-gestor`: o e-mail pertence a outra conta (SOLICITANTE); nada mudou e ela NÃO é gestora.
 */
export type ResultadoDoSeed = 'criada' | 'vinculos-acrescentados' | 'preservada' | 'preservada-sem-perfil-gestor';

async function vincularAContaExistente(email: string, condominios: Parameters<typeof acrescentarCondominiosAoGestor>[1]): Promise<ResultadoDoSeed> {
  const existente = await buscarUsuarioPorEmail(email);
  if (existente?.perfil !== 'GESTOR') return 'preservada-sem-perfil-gestor';
  return (await acrescentarCondominiosAoGestor(email, condominios)) ? 'vinculos-acrescentados' : 'preservada';
}

/**
 * Provisiona a conta de gestão e a vincula a 1 ou mais condomínios. Nunca altera nome, senha ou perfil de uma conta
 * existente nem remove vínculos: com o e-mail de um gestor existente, só acrescenta os condomínios informados.
 */
export async function provisionarGestor({ nome, email, senha, condominios: nomes }: ContaDoSeed): Promise<ResultadoDoSeed> {
  const encontrados = await buscarCondominiosPorNomes(nomes);
  const faltantes = nomes.filter((nomeBuscado) => !encontrados.some((condominio) => condominio.nome === nomeBuscado));
  if (faltantes.length > 0) throw new CondominioInexistenteError(faltantes);
  const ids = encontrados.map((condominio) => condominio._id);

  // Evita o custo do bcrypt quando a conta já existe.
  if (await buscarUsuarioPorEmail(email)) return vincularAContaExistente(email, ids);

  const senhaHash = await bcrypt.hash(senha, BCRYPT_CUSTO);
  if (await criarGestorSeAusente({ nome, email, senhaHash, condominios: ids })) return 'criada';
  // Outra execução criou a conta entre a consulta e o upsert.
  return vincularAContaExistente(email, ids);
}
