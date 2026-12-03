import bcrypt from 'bcrypt';
import type { z } from 'zod';
import type { contaSchema } from './identidade.schemas.js';
import { BCRYPT_CUSTO } from './identidade.service.js';
import { buscarUsuarioPorEmail, criarGestorSeAusente } from './user.repository.js';

export type ContaDoSeed = z.infer<typeof contaSchema>;

/**
 * - `criada`: a conta GESTOR não existia e foi criada.
 * - `preservada`: já existia uma conta GESTOR com o e-mail; nada foi alterado.
 * - `preservada-sem-perfil-gestor`: o e-mail pertence a outra conta (SOLICITANTE); nada foi alterado e ela NÃO é gestora.
 */
export type ResultadoDoSeed = 'criada' | 'preservada' | 'preservada-sem-perfil-gestor';

async function resultadoParaContaExistente(email: string): Promise<ResultadoDoSeed> {
  const existente = await buscarUsuarioPorEmail(email);
  return existente?.perfil === 'GESTOR' ? 'preservada' : 'preservada-sem-perfil-gestor';
}

/** Provisiona a conta inicial de gestão. Nunca altera uma conta existente. */
export async function provisionarGestor({ nome, email, senha }: ContaDoSeed): Promise<ResultadoDoSeed> {
  // Evita o custo do bcrypt quando a conta já existe.
  if (await buscarUsuarioPorEmail(email)) return resultadoParaContaExistente(email);

  const senhaHash = await bcrypt.hash(senha, BCRYPT_CUSTO);
  if (await criarGestorSeAusente({ nome, email, senhaHash })) return 'criada';
  // Outra execução criou a conta entre a consulta e o upsert.
  return resultadoParaContaExistente(email);
}
