import mongoose from 'mongoose';
import { z } from 'zod';
import { mongoUriSchema } from '../../shared/core/env.js';
import { Condominio } from './condominio.model.js';
import { condominioSeedSchema } from './identidade.schemas.js';
import { provisionarCondominio } from './provisionar-condominio.js';

async function seedCondominio() {
  const mongoUri = mongoUriSchema.parse(process.env.MONGODB_URI);
  const entrada = condominioSeedSchema.parse({
    nome: process.env.SEED_CONDOMINIO_NOME,
    rotacionar: process.env.SEED_CONDOMINIO_ROTACIONAR || undefined,
  });

  try {
    await mongoose.connect(mongoUri);
    await Condominio.init();

    const resultado = await provisionarCondominio(entrada);
    if (resultado.resultado === 'preservado') {
      console.log('O condomínio já existe e foi preservado. O convite atual não é exibido de novo; '
        + 'para gerar outro e invalidar o atual, defina SEED_CONDOMINIO_ROTACIONAR=true.');
      return;
    }
    console.log(resultado.resultado === 'criado' ? 'Condomínio criado.' : 'Convite rotacionado. O código anterior deixou de valer.');
    console.log(`Código de convite (exibido uma única vez, guarde-o): ${resultado.codigo}`);
  } finally {
    await mongoose.disconnect();
  }
}

seedCondominio().catch((error: unknown) => {
  if (error instanceof z.ZodError) {
    console.error('Confira MONGODB_URI, SEED_CONDOMINIO_NOME e SEED_CONDOMINIO_ROTACIONAR (true ou false).');
  } else {
    console.error('Falha ao provisionar o condomínio.');
  }
  process.exitCode = 1;
});
