import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { User } from '../../src/features/identidade/user.model.js';

const executar = promisify(execFile);
const SENHA = 'senha-do-gestor';
const base = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27018';

/** Roda o comando real (`npm run seed:gestor`, via tsx) contra o banco de teste. */
describe('seed:gestor', () => {
  const dbName = `resolve_ai_seed_${randomUUID().replaceAll('-', '')}`;
  const uri = `${base.replace(/\/+$/, '')}/${dbName}`;

  const rodarSeed = async (env: Record<string, string>) => {
    try {
      const { stdout } = await executar('npx', ['tsx', 'src/features/identidade/seed-gestor.ts'], {
        env: { PATH: process.env.PATH, MONGODB_URI: uri, ...env },
        timeout: 30_000,
      });
      return { codigo: 0, stdout };
    } catch (error) {
      const { code, stdout, stderr } = error as { code: number; stdout: string; stderr: string };
      return { codigo: code, stdout: stdout + stderr };
    }
  };
  const envGestor = { SEED_GESTOR_NOME: 'Gabriel Gestor', SEED_GESTOR_EMAIL: 'Gestor@Example.com', SEED_GESTOR_SENHA: SENHA };

  beforeAll(async () => {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3_000 });
  });

  afterAll(async () => {
    try {
      if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });

  it('cria o GESTOR com senha em hash e, na segunda execução, preserva sem duplicar', async () => {
    const primeira = await rodarSeed(envGestor);
    expect(primeira).toMatchObject({ codigo: 0 });
    expect(primeira.stdout).toContain('Conta GESTOR criada.');

    const criada = await User.findOne({ email: 'gestor@example.com' }).select('+senhaHash').lean();
    expect(criada).toMatchObject({ nome: 'Gabriel Gestor', perfil: 'GESTOR' });
    expect(criada?.senhaHash).not.toBe(SENHA);
    expect(await bcrypt.compare(SENHA, criada!.senhaHash)).toBe(true);

    // Segunda execução com nome e senha diferentes: a conta existente não pode mudar.
    const segunda = await rodarSeed({ ...envGestor, SEED_GESTOR_NOME: 'Outro Nome', SEED_GESTOR_SENHA: 'outra-senha-123' });
    expect(segunda).toMatchObject({ codigo: 0 });
    expect(segunda.stdout).toContain('Conta preservada.');

    expect(await User.countDocuments({ email: 'gestor@example.com' })).toBe(1);
    const depois = await User.findOne({ email: 'gestor@example.com' }).select('+senhaHash').lean();
    expect(depois).toMatchObject({ nome: 'Gabriel Gestor', perfil: 'GESTOR', senhaHash: criada?.senhaHash });
    expect(depois?.updatedAt).toEqual(criada?.updatedAt);
    expect(primeira.stdout + segunda.stdout).not.toContain(SENHA);
  }, 60_000);

  it('não altera nem promove uma conta SOLICITANTE com o mesmo e-mail', async () => {
    await User.create({ nome: 'Ana', email: 'ana@example.com', senhaHash: await bcrypt.hash('senha-segura', 4), perfil: 'SOLICITANTE' });

    const resultado = await rodarSeed({ ...envGestor, SEED_GESTOR_EMAIL: 'ana@example.com' });

    expect(resultado.codigo).toBe(1);
    expect(resultado.stdout).toContain('não é GESTOR');
    expect(await User.findOne({ email: 'ana@example.com' })).toMatchObject({ perfil: 'SOLICITANTE', nome: 'Ana' });
  }, 60_000);

  it.each([
    ['e-mail ausente', { SEED_GESTOR_EMAIL: '' }],
    ['senha curta', { SEED_GESTOR_SENHA: '1234567' }],
    ['nome ausente', { SEED_GESTOR_NOME: '' }],
  ])('falha sem criar conta quando há %s', async (_caso, alteracao) => {
    const antes = await User.countDocuments();

    const resultado = await rodarSeed({ ...envGestor, ...alteracao });

    expect(resultado.codigo).toBe(1);
    expect(resultado.stdout).toContain('Confira MONGODB_URI e as variáveis SEED_GESTOR_NOME');
    expect(await User.countDocuments()).toBe(antes);
  }, 30_000);
});
