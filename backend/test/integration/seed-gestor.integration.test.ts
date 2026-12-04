import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Condominio } from '../../src/features/identidade/condominio.model.js';
import { hashConvite } from '../../src/features/identidade/convite.js';
import { User } from '../../src/features/identidade/user.model.js';

const executar = promisify(execFile);
const SENHA = 'senha-do-gestor';
const base = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27018';

/** Roda os comandos reais (`seed:condominio` e `seed:gestor`, via tsx) contra o banco de teste. */
describe('seeds de condomínio e de gestor', () => {
  const dbName = `resolve_ai_seed_${randomUUID().replaceAll('-', '')}`;
  const uri = `${base.replace(/\/+$/, '')}/${dbName}`;

  const rodar = async (script: 'seed-gestor' | 'seed-condominio', env: Record<string, string>) => {
    try {
      const { stdout } = await executar('npx', ['tsx', `src/features/identidade/${script}.ts`], {
        env: { PATH: process.env.PATH, MONGODB_URI: uri, ...env },
        timeout: 30_000,
      });
      return { codigo: 0, stdout };
    } catch (error) {
      const { code, stdout, stderr } = error as { code: number; stdout: string; stderr: string };
      return { codigo: code, stdout: stdout + stderr };
    }
  };
  const condominio = (nome: string, extra: Record<string, string> = {}) => rodar('seed-condominio', { SEED_CONDOMINIO_NOME: nome, ...extra });
  const gestor = (extra: Record<string, string> = {}) => rodar('seed-gestor', {
    SEED_GESTOR_NOME: 'Gabriel Gestor', SEED_GESTOR_EMAIL: 'Gestor@Example.com', SEED_GESTOR_SENHA: SENHA, SEED_GESTOR_CONDOMINIOS: 'Aurora, Bela Vista', ...extra,
  });
  const codigoDe = (saida: string) => /: (\S+)$/m.exec(saida)?.[1] ?? '';
  const vinculosDe = async (email: string) => {
    const conta = await User.findOne({ email }).populate('condominios', 'nome').lean();
    return (conta?.condominios as unknown as { nome: string }[] | undefined)?.map((c) => c.nome).sort();
  };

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

  describe('seed:condominio', () => {
    it('cria o condomínio e mostra o convite uma única vez, guardando só o hash', async () => {
      const resultado = await condominio('Aurora');

      expect(resultado.codigo).toBe(0);
      expect(resultado.stdout).toContain('Condomínio criado.');
      const codigo = codigoDe(resultado.stdout);
      expect(codigo).toMatch(/^[A-Za-z0-9_-]{32}$/);

      const salvo = await Condominio.findOne({ nome: 'Aurora' }).select('+conviteHash').lean();
      expect(salvo?.conviteHash).toBe(hashConvite(codigo));
      expect(JSON.stringify(salvo)).not.toContain(codigo);
    });

    it('preserva o condomínio existente sem exibir nem trocar o convite', async () => {
      const antes = await Condominio.findOne({ nome: 'Aurora' }).select('+conviteHash').lean();

      const resultado = await condominio('Aurora');

      expect(resultado.codigo).toBe(0);
      expect(resultado.stdout).toContain('foi preservado');
      expect(resultado.stdout).not.toMatch(/[A-Za-z0-9_-]{32}/);
      expect(await Condominio.countDocuments({ nome: 'Aurora' })).toBe(1);
      expect((await Condominio.findOne({ nome: 'Aurora' }).select('+conviteHash').lean())?.conviteHash).toBe(antes?.conviteHash);
    });

    it('rotaciona o convite: o código anterior deixa de valer', async () => {
      const antes = await Condominio.findOne({ nome: 'Aurora' }).select('+conviteHash').lean();

      const resultado = await condominio('Aurora', { SEED_CONDOMINIO_ROTACIONAR: 'true' });

      expect(resultado.codigo).toBe(0);
      expect(resultado.stdout).toContain('Convite rotacionado');
      const novo = codigoDe(resultado.stdout);
      const depois = await Condominio.findOne({ nome: 'Aurora' }).select('+conviteHash').lean();
      expect(depois?.conviteHash).toBe(hashConvite(novo));
      expect(depois?.conviteHash).not.toBe(antes?.conviteHash);
      expect(await Condominio.countDocuments({ nome: 'Aurora' })).toBe(1);
    });

    it.each([
      ['nome ausente', { SEED_CONDOMINIO_NOME: '' }],
      ['rotacionar inválido', { SEED_CONDOMINIO_ROTACIONAR: 'talvez' }],
    ])('falha sem criar nada com %s', async (_caso, alteracao) => {
      const antes = await Condominio.countDocuments();

      const resultado = await condominio('Qualquer', alteracao);

      expect(resultado.codigo).toBe(1);
      expect(resultado.stdout).toContain('Confira MONGODB_URI, SEED_CONDOMINIO_NOME');
      expect(await Condominio.countDocuments()).toBe(antes);
    });
  });

  describe('seed:gestor', () => {
    beforeAll(async () => {
      await condominio('Bela Vista');
      await condominio('Cedro');
    });

    it('falha, sem criar a conta, quando um condomínio informado não existe', async () => {
      const resultado = await gestor({ SEED_GESTOR_CONDOMINIOS: 'Aurora, Inexistente' });

      expect(resultado.codigo).toBe(1);
      expect(resultado.stdout).toContain('Condomínio não encontrado: Inexistente');
      expect(await User.countDocuments({ email: 'gestor@example.com' })).toBe(0);
    });

    it.each([['ausente', ''], ['só vírgulas', ' , ']])('falha sem criar a conta quando SEED_GESTOR_CONDOMINIOS está %s', async (_caso, valor) => {
      const resultado = await gestor({ SEED_GESTOR_CONDOMINIOS: valor });

      expect(resultado.codigo).toBe(1);
      expect(resultado.stdout).toContain('SEED_GESTOR_CONDOMINIOS');
      expect(await User.countDocuments({ email: 'gestor@example.com' })).toBe(0);
    });

    it('cria o GESTOR com hash e 2 condomínios e, na segunda execução, preserva e acrescenta só o vínculo novo', async () => {
      const primeira = await gestor();
      expect(primeira).toMatchObject({ codigo: 0 });
      expect(primeira.stdout).toContain('Conta GESTOR criada.');

      const criada = await User.findOne({ email: 'gestor@example.com' }).select('+senhaHash').lean();
      expect(criada).toMatchObject({ nome: 'Gabriel Gestor', perfil: 'GESTOR' });
      expect(criada?.senhaHash).not.toBe(SENHA);
      expect(await bcrypt.compare(SENHA, criada!.senhaHash)).toBe(true);
      expect(await vinculosDe('gestor@example.com')).toEqual(['Aurora', 'Bela Vista']);

      // Mesmo e-mail, outro nome e outra senha e um condomínio a mais: só o vínculo é acrescentado.
      const segunda = await gestor({ SEED_GESTOR_NOME: 'Outro Nome', SEED_GESTOR_SENHA: 'outra-senha-123', SEED_GESTOR_CONDOMINIOS: 'Cedro' });
      expect(segunda).toMatchObject({ codigo: 0 });
      expect(segunda.stdout).toContain('condomínios acrescentados');

      expect(await User.countDocuments({ email: 'gestor@example.com' })).toBe(1);
      const depois = await User.findOne({ email: 'gestor@example.com' }).select('+senhaHash').lean();
      expect(depois).toMatchObject({ nome: 'Gabriel Gestor', perfil: 'GESTOR', senhaHash: criada?.senhaHash });
      expect(await vinculosDe('gestor@example.com')).toEqual(['Aurora', 'Bela Vista', 'Cedro']);
      expect(primeira.stdout + segunda.stdout).not.toContain(SENHA);
    }, 60_000);

    it('repetir o comando é idempotente: nada muda e não duplica vínculos', async () => {
      const resultado = await gestor({ SEED_GESTOR_CONDOMINIOS: 'Aurora, Cedro' });

      expect(resultado.codigo).toBe(0);
      expect(resultado.stdout).toContain('Conta preservada.');
      expect(resultado.stdout).not.toContain('acrescentados');
      expect(await vinculosDe('gestor@example.com')).toEqual(['Aurora', 'Bela Vista', 'Cedro']);
    }, 60_000);

    it('permite vários gestores no mesmo condomínio', async () => {
      const resultado = await gestor({ SEED_GESTOR_NOME: 'Segundo Gestor', SEED_GESTOR_EMAIL: 'segundo@example.com', SEED_GESTOR_CONDOMINIOS: 'Aurora' });

      expect(resultado.codigo).toBe(0);
      expect(await vinculosDe('segundo@example.com')).toEqual(['Aurora']);
      const aurora = await Condominio.findOne({ nome: 'Aurora' }).orFail();
      expect(await User.countDocuments({ perfil: 'GESTOR', condominios: aurora._id })).toBe(2);
    }, 60_000);

    it('não altera nem promove uma conta SOLICITANTE com o mesmo e-mail', async () => {
      await User.create({ nome: 'Ana', email: 'ana@example.com', senhaHash: await bcrypt.hash('senha-segura', 4), perfil: 'SOLICITANTE' });

      const resultado = await gestor({ SEED_GESTOR_EMAIL: 'ana@example.com' });

      expect(resultado.codigo).toBe(1);
      expect(resultado.stdout).toContain('não é GESTOR');
      const ana = await User.findOne({ email: 'ana@example.com' }).lean();
      expect(ana).toMatchObject({ perfil: 'SOLICITANTE', nome: 'Ana' });
      expect(ana?.condominios).toBeUndefined();
    }, 60_000);

    it.each([
      ['e-mail ausente', { SEED_GESTOR_EMAIL: '' }],
      ['senha curta', { SEED_GESTOR_SENHA: '1234567' }],
      ['nome ausente', { SEED_GESTOR_NOME: '' }],
    ])('falha sem criar conta quando há %s', async (_caso, alteracao) => {
      const antes = await User.countDocuments();

      const resultado = await gestor(alteracao);

      expect(resultado.codigo).toBe(1);
      expect(resultado.stdout).toContain('Confira MONGODB_URI e as variáveis SEED_GESTOR_NOME');
      expect(await User.countDocuments()).toBe(antes);
    }, 30_000);
  });
});
