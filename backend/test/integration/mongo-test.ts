import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';

export async function conectarBancoDeTeste() {
  // O nome gerado sobrescreve qualquer banco presente na URI.
  const dbName = `resolve_ai_test_${randomUUID().replaceAll('-', '')}`;
  const uri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27018';
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 3_000 });
  return async () => {
    try {
      if (mongoose.connection.name === dbName) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  };
}
