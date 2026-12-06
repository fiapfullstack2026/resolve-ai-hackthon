import mongoose from 'mongoose';
import { createApp } from './app.js';
import { criarEnviadorSmtp } from './shared/core/email.js';
import { limitesDoEnv, loadEnv } from './shared/core/env.js';

async function start() {
  const env = loadEnv();
  await mongoose.connect(env.MONGODB_URI);

  const app = createApp(
    env.CORS_ORIGIN,
    { jwtSecret: env.JWT_SECRET, jwtExpiresIn: env.JWT_EXPIRES_IN },
    limitesDoEnv(env),
    {
      enviador: criarEnviadorSmtp({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        usuario: env.SMTP_USER,
        senha: env.SMTP_PASSWORD,
        remetente: env.EMAIL_REMETENTE,
      }),
      urlBase: env.APP_URL_BASE,
      validadeMinutos: env.REDEFINICAO_SENHA_VALIDADE_MINUTOS,
    },
    { trustProxy: env.TRUST_PROXY, uploadDir: env.UPLOAD_DIR },
  );
  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`API Resolve Aí na porta ${env.PORT}.`);
  });
  server.on('error', async (error) => {
    console.error('Falha ao iniciar o servidor HTTP.', error.message);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
}

start().catch(async () => {
  console.error('Falha ao iniciar a API. Confira as variáveis de ambiente e a conexão com MongoDB.');
  process.exitCode = 1;
  await mongoose.disconnect();
});
