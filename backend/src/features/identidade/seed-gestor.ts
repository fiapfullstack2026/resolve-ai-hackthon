import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { z } from 'zod';
import { mongoUriSchema } from '../../shared/core/env.js';
import { cadastroSchema } from './identidade.schemas.js';
import { User } from './user.model.js';

async function seedGestor() {
  const mongoUri = mongoUriSchema.parse(process.env.MONGODB_URI);
  const { nome, email, senha } = cadastroSchema.parse({
    nome: process.env.SEED_GESTOR_NOME,
    email: process.env.SEED_GESTOR_EMAIL,
    senha: process.env.SEED_GESTOR_SENHA,
  });

  try {
    await mongoose.connect(mongoUri);
    await User.init();

    if (await User.exists({ email })) {
      console.log('Já existe uma conta para esse e-mail. Conta preservada.');
      return;
    }

    const senhaHash = await bcrypt.hash(senha, 12);
    const now = new Date();
    const result = await User.updateOne(
      { email },
      {
        $setOnInsert: {
          nome, senhaHash, perfil: 'GESTOR', createdAt: now, updatedAt: now,
        },
      },
      { upsert: true, timestamps: false, runValidators: true },
    );

    console.log(result.upsertedCount === 1
      ? 'Conta GESTOR criada.'
      : 'Já existe uma conta para esse e-mail. Conta preservada.');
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
