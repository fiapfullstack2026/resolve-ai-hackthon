import nodemailer from 'nodemailer';

export interface MensagemEmail {
  para: string;
  assunto: string;
  /** Corpo em texto puro. */
  texto: string;
}

/** Quem envia e-mails. A API só conhece esta interface; trocar o provedor é trocar a implementação. */
export interface EnviadorEmail {
  enviar(mensagem: MensagemEmail): Promise<void>;
}

export interface ConfigSmtp {
  host: string;
  port: number;
  /** TLS desde a conexão (porta 465). Com `false`, usa STARTTLS quando o servidor oferece. */
  secure: boolean;
  usuario?: string;
  senha?: string;
  /** Remetente, por exemplo `Resolve Aí <no-reply@example.com>`. */
  remetente: string;
}

export function criarEnviadorSmtp(config: ConfigSmtp): EnviadorEmail {
  const autenticado = Boolean(config.usuario && config.senha);
  const transporte = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    // Com credenciais, exige TLS: a senha do SMTP nunca trafega em texto puro.
    requireTLS: autenticado && !config.secure,
    ...(autenticado && { auth: { user: config.usuario, pass: config.senha } }),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  return {
    async enviar({ para, assunto, texto }) {
      await transporte.sendMail({ from: config.remetente, to: para, subject: assunto, text: texto });
    },
  };
}
