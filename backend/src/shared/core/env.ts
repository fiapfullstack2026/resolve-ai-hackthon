import { z } from 'zod';
import type { ConfigLimites } from '../../features/identidade/limites.js';

export const mongoUriSchema = z.string().regex(/^mongodb(?:\+srv)?:\/\//);

/** Uma ou mais origens separadas por vírgula, ex.: "http://localhost:5173,http://127.0.0.1:5173". */
export const corsOriginSchema = z.string()
  .transform((valor) => valor.split(',').map((origem) => origem.trim()).filter(Boolean))
  .pipe(z.array(z.string().url()).min(1));

/**
 * Quantos proxies confiáveis existem entre o cliente e a API. `false` (padrão) usa o IP da conexão; um número usa o
 * IP informado por esse número de proxies em `X-Forwarded-For`. Um valor errado deixa todos os clientes com o mesmo
 * IP ou permite forjar o IP, e o limite por IP deixa de valer.
 */
export const trustProxySchema = z.string().trim()
  .transform((valor, ctx) => {
    if (valor === 'false') return false as const;
    if (/^[1-9]\d{0,1}$/.test(valor)) return Number(valor);
    ctx.addIssue({ code: 'custom', message: 'Use "false" ou o número de proxies (1 a 99).' });
    return z.NEVER;
  });

const tentativas = (padrao: number) => z.coerce.number().int().min(1).max(10_000).default(padrao);

/** O Compose repassa variáveis não definidas como string vazia; aqui "" equivale a ausente. */
const opcional = z.preprocess((valor) => (valor === '' ? undefined : valor), z.string().min(1).optional());

const booleano = z.enum(['true', 'false']).transform((valor) => valor === 'true');

const envSchema = z.object({
  NODE_ENV: z.string().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGODB_URI: mongoUriSchema,
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*(?:ms|s|m|h|d|w|y)$/).default('1h'),
  CORS_ORIGIN: corsOriginSchema.default('http://localhost:5173,http://127.0.0.1:5173'),
  UPLOAD_DIR: z.string().min(1).default('./uploads'),
  TRUST_PROXY: trustProxySchema.default('false'),
  LIMITE_JANELA_MINUTOS: z.coerce.number().int().min(1).max(1440).default(15),
  LIMITE_LOGIN_POR_EMAIL: tentativas(5),
  LIMITE_LOGIN_POR_IP: tentativas(20),
  LIMITE_CADASTRO_POR_IP: tentativas(20),
  LIMITE_CONVITE_INVALIDO_POR_IP: tentativas(5),
  LIMITE_RECUPERACAO_POR_EMAIL: tentativas(3),
  LIMITE_RECUPERACAO_POR_IP: tentativas(10),
  LIMITE_REDEFINICAO_POR_IP: tentativas(10),
  // E-mail da recuperação de senha. Obrigatórios: sem eles o link de redefinição não chegaria a ninguém.
  SMTP_HOST: z.string().trim().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: booleano.default('false'),
  SMTP_USER: opcional,
  SMTP_PASSWORD: opcional,
  EMAIL_REMETENTE: z.string().trim().min(3),
  /** URL do frontend usada no link do e-mail. Fora do desenvolvimento, só HTTPS. */
  APP_URL_BASE: z.string().trim().url().refine((url) => /^https?:\/\//.test(url), 'Use http ou https.'),
  REDEFINICAO_SENHA_VALIDADE_MINUTOS: z.coerce.number().int().min(5).max(1440).default(30),
}).superRefine((env, ctx) => {
  if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) {
    ctx.addIssue({ code: 'custom', path: ['SMTP_PASSWORD'], message: 'Informe SMTP_USER e SMTP_PASSWORD juntos, ou nenhum.' });
  }
  if (env.NODE_ENV === 'production' && !env.APP_URL_BASE.startsWith('https://')) {
    ctx.addIssue({ code: 'custom', path: ['APP_URL_BASE'], message: 'Em produção, o link do e-mail deve usar HTTPS.' });
  }
});

type Env = z.infer<typeof envSchema>;

export function limitesDoEnv(env: Env): ConfigLimites {
  const janelaMs = env.LIMITE_JANELA_MINUTOS * 60_000;
  return {
    loginPorEmail: { max: env.LIMITE_LOGIN_POR_EMAIL, janelaMs },
    loginPorIp: { max: env.LIMITE_LOGIN_POR_IP, janelaMs },
    cadastroPorIp: { max: env.LIMITE_CADASTRO_POR_IP, janelaMs },
    conviteInvalidoPorIp: { max: env.LIMITE_CONVITE_INVALIDO_POR_IP, janelaMs },
    recuperacaoPorEmail: { max: env.LIMITE_RECUPERACAO_POR_EMAIL, janelaMs },
    recuperacaoPorIp: { max: env.LIMITE_RECUPERACAO_POR_IP, janelaMs },
    redefinicaoPorIp: { max: env.LIMITE_REDEFINICAO_POR_IP, janelaMs },
  };
}

export function loadEnv() {
  return envSchema.parse(process.env);
}
