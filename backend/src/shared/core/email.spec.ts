import { beforeEach, describe, expect, it, vi } from 'vitest';
import { criarEnviadorSmtp } from './email.js';

const { sendMail, createTransport } = vi.hoisted(() => {
  const sendMail = vi.fn();
  return { sendMail, createTransport: vi.fn(() => ({ sendMail })) };
});
vi.mock('nodemailer', () => ({ default: { createTransport } }));

const base = { host: 'smtp.example.com', port: 587, secure: false, remetente: 'Resolve Aí <no-reply@example.com>' };

beforeEach(() => {
  sendMail.mockReset();
  createTransport.mockClear();
});

describe('criarEnviadorSmtp', () => {
  it('envia texto puro com o remetente configurado', async () => {
    sendMail.mockResolvedValue({});

    await criarEnviadorSmtp(base).enviar({ para: 'ana@example.com', assunto: 'Assunto', texto: 'Corpo' });

    expect(sendMail).toHaveBeenCalledWith({ from: base.remetente, to: 'ana@example.com', subject: 'Assunto', text: 'Corpo' });
  });

  it('sem credenciais, não autentica nem exige TLS (coletor local)', () => {
    criarEnviadorSmtp(base);

    const opcoes = (createTransport.mock.calls[0] as unknown as [Record<string, unknown>])[0];
    expect(opcoes).toMatchObject({ host: 'smtp.example.com', port: 587, secure: false, requireTLS: false });
    expect(opcoes).not.toHaveProperty('auth');
  });

  it('com credenciais, exige TLS para a senha do SMTP não trafegar em texto puro', () => {
    criarEnviadorSmtp({ ...base, usuario: 'conta', senha: 'senha-de-app' });

    expect((createTransport.mock.calls[0] as unknown as [Record<string, unknown>])[0])
      .toMatchObject({ requireTLS: true, auth: { user: 'conta', pass: 'senha-de-app' } });
  });

  it('com TLS direto (porta 465), não pede STARTTLS por cima', () => {
    criarEnviadorSmtp({ ...base, port: 465, secure: true, usuario: 'conta', senha: 'senha-de-app' });

    expect((createTransport.mock.calls[0] as unknown as [Record<string, unknown>])[0])
      .toMatchObject({ secure: true, requireTLS: false });
  });

  it('define tempos limite para não prender a API em um SMTP lento', () => {
    criarEnviadorSmtp(base);

    expect((createTransport.mock.calls[0] as unknown as [Record<string, unknown>])[0])
      .toMatchObject({ connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
  });

  it('propaga a falha do transporte', async () => {
    sendMail.mockRejectedValue(new Error('conexão recusada'));

    await expect(criarEnviadorSmtp(base).enviar({ para: 'a@b.com', assunto: 'x', texto: 'y' })).rejects.toThrow('conexão recusada');
  });
});
