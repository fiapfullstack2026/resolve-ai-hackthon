import { describe, expect, it } from 'vitest';
import {
  gerarTokenDeRedefinicao, hashTokenDeRedefinicao, montarEmailDeRedefinicao, montarLinkDeRedefinicao,
} from './redefinicao-senha.js';

describe('token de redefinição', () => {
  it('gera tokens aleatórios e longos (256 bits em base64url)', () => {
    const tokens = new Set(Array.from({ length: 50 }, gerarTokenDeRedefinicao));

    expect(tokens.size).toBe(50);
    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('o hash é estável, ignora espaços nas pontas e não revela o token', () => {
    const hash = hashTokenDeRedefinicao('abc');

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashTokenDeRedefinicao(' abc ')).toBe(hash);
    expect(hashTokenDeRedefinicao('abd')).not.toBe(hash);
    expect(hash).not.toContain('abc');
  });
});

describe('montarLinkDeRedefinicao', () => {
  it('põe o token no fragmento, que não vai ao servidor nem ao Referer', () => {
    const link = new URL(montarLinkDeRedefinicao('https://app.example.com', 'tok-123'));

    expect(link.pathname).toBe('/redefinir-senha');
    expect(link.hash).toBe('#token=tok-123');
    expect(link.search).toBe('');
  });

  it('não duplica a barra final da base', () => {
    expect(montarLinkDeRedefinicao('http://localhost:5173/', 't')).toBe('http://localhost:5173/redefinir-senha#token=t');
  });
});

describe('montarEmailDeRedefinicao', () => {
  it('inclui o link, a validade e a orientação para ignorar se não foi o usuário', () => {
    const { assunto, texto } = montarEmailDeRedefinicao({ nome: 'Ana', link: 'https://x.test/redefinir-senha#token=t', validadeMinutos: 30 });

    expect(assunto).toBe('Redefinir sua senha no Resolve Aí');
    expect(texto).toContain('Olá, Ana.');
    expect(texto).toContain('https://x.test/redefinir-senha#token=t');
    expect(texto).toContain('30 minutos');
    expect(texto).toContain('ignore este e-mail');
  });
});
