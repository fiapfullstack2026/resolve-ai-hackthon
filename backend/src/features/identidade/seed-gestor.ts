import mongoose from 'mongoose';
import { z } from 'zod';
import { mongoUriSchema } from '../../shared/core/env.js';
import { contaSchema } from './identidade.schemas.js';
import { provisionarGestor } from './provisionar-gestor.js';
import { User } from './user.model.js';

const MENSAGENS = {
  criada: 'Conta GESTOR criada.',
  preservada: 'Já existe uma conta GESTOR para esse e-mail. Conta preservada.',
  'preservada-sem-perfil-gestor':
    'Esse e-mail já pertence a uma conta que não é GESTOR. Nada foi alterado; use outro e-mail.',
} as const;

async function seedGestor() {
  const mongoUri = mongoUriSchema.parse(process.env.MONGODB_URI);
  const conta = contaSchema.parse({
    nome: process.env.SEED_GESTOR_NOME,
    email: process.env.SEED_GESTOR_EMAIL,
    senha: process.env.SEED_GESTOR_SENHA,
  });

  try {
    await mongoose.connect(mongoUri);
    await User.init();

    const resultado = await provisionarGestor(conta);
    console.log(MENSAGENS[resultado]);
    if (resultado === 'preservada-sem-perfil-gestor') process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedGestor().catch((error: unknown) => {
  if (error instanceof z.ZodError) {
    console.error('Confira MONGODB_URI e as variáveis SEED_GESTOR_NOME, SEED_GESTOR_EMAIL e SEED_GESTOR_SENHA.');
  } else {
    console.error('Falha ao provisionar a conta GESTOR.');
  }
  process.exitCode = 1;
});
