import { createHash, randomBytes } from 'node:crypto';

/** Código de convite: 24 bytes aleatórios (192 bits) em base64url, 32 caracteres. */
export const gerarConvite = () => randomBytes(24).toString('base64url');

/**
 * Hash para guardar e consultar o convite. SHA-256 basta porque o código tem alta entropia
 * (não é uma senha escolhida por pessoa) e permite buscar o condomínio direto pelo hash.
 */
export const hashConvite = (codigo: string) => createHash('sha256').update(codigo.trim()).digest('hex');
