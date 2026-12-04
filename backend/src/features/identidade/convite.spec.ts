import { describe, expect, it } from 'vitest';
import { gerarConvite, hashConvite } from './convite.js';

describe('convite', () => {
  it('gera códigos aleatórios e longos (192 bits em base64url)', () => {
    const codigos = new Set(Array.from({ length: 50 }, gerarConvite));

    expect(codigos.size).toBe(50);
    for (const codigo of codigos) expect(codigo).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it('o hash é estável, ignora espaços nas pontas e não revela o código', () => {
    const hash = hashConvite('abc');

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashConvite(' abc ')).toBe(hash);
    expect(hashConvite('abd')).not.toBe(hash);
    expect(hash).not.toContain('abc');
  });
});
