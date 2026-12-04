import { once } from 'node:events';
import type { Server } from 'node:http';
import mongoose, { model, Schema, type Types } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { provisionarGestor } from '../../src/features/identidade/provisionar-gestor.js';
import { User } from '../../src/features/identidade/user.model.js';
import { buscarUsuarioPorId } from '../../src/features/identidade/user.repository.js';
import { condominiosPermitidos } from '../../src/shared/core/auth.js';
import { LIMITES_TESTE, RECUPERACAO_TESTE, SESSAO_TESTE } from './config-teste.js';
import { criarCondominioDeTeste } from './condominios.js';
import { conectarBancoDeTeste } from './mongo-test.js';

// Representa a coleção de ocorrências das próximas issues: um documento com `condominioId`.
const Registro = model('RegistroDeTeste', new Schema({ titulo: String, condominioId: Schema.Types.ObjectId }));

describe('vínculo com condomínios e isolamento', () => {
  let server: Server;
  let baseUrl: string;
  let encerrarBanco: (() => Promise<void>) | undefined;
  let aurora: Awaited<ReturnType<typeof criarCondominioDeTeste>>;
  let belaVista: Awaited<ReturnType<typeof criarCondominioDeTeste>>;

  const post = (caminho: string, body: unknown) => fetch(`${baseUrl}/api/v1${caminho}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const entrar = async (email: string, senha: string) =>
    (await (await post('/auth/login', { email, senha })).json()) as { token: string; usuario: { id: string } };
  const cadastrar = async (email: string, codigoConvite: string) =>
    ((await (await post('/auth/cadastro', { nome: email, email, codigoConvite, bloco: 'A', apartamento: '1', senha: 'senha-segura' })).json()) as { id: string });
  /** O que o usuário da sessão enxergaria numa consulta filtrada pelo helper de autorização. */
  const titulosVisiveis = async (id: string) => {
    const usuario = await buscarUsuarioPorId(id);
    if (!usuario) throw new Error('Usuário de teste ausente.');
    const registros = await Registro.find({ condominioId: { $in: condominiosPermitidos(usuario) } }).sort('titulo');
    return registros.map((registro) => registro.titulo);
  };

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await User.init();
    server = createApp('http://localhost:5173', SESSAO_TESTE, LIMITES_TESTE, RECUPERACAO_TESTE).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Não foi possível determinar a porta da API de teste.');
    baseUrl = `http://127.0.0.1:${address.port}`;

    aurora = await criarCondominioDeTeste('Residencial Aurora');
    belaVista = await criarCondominioDeTeste('Bela Vista');
    const doCondominio = (id: string) => new mongoose.Types.ObjectId(id) as Types.ObjectId;
    await Registro.insertMany([
      { titulo: 'aurora-1', condominioId: doCondominio(aurora.id) },
      { titulo: 'aurora-2', condominioId: doCondominio(aurora.id) },
      { titulo: 'bela-1', condominioId: doCondominio(belaVista.id) },
    ]);
  });

  afterAll(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    await mongoose.connection.dropCollection('registrodetestes').catch(() => undefined);
    await encerrarBanco?.();
  });

  it('o solicitante enxerga só o condomínio do seu convite', async () => {
    const ana = await cadastrar('ana@example.com', aurora.codigo);
    const bia = await cadastrar('bia@example.com', belaVista.codigo);

    expect(await titulosVisiveis(ana.id)).toEqual(['aurora-1', 'aurora-2']);
    expect(await titulosVisiveis(bia.id)).toEqual(['bela-1']);
  });

  it('o solicitante vinculado a um condomínio nunca recebe vínculos do outro, mesmo em /auth/me', async () => {
    const { token } = await entrar('ana@example.com', 'senha-segura');
    const me = await (await fetch(`${baseUrl}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${token}` } })).json();

    expect(me.condominio).toEqual({ id: aurora.id, nome: 'Residencial Aurora' });
    expect(me.condominios).toBeUndefined();
  });

  it('o gestor com 2 condomínios enxerga os dois', async () => {
    const gestor = await provisionarGestor({ nome: 'Gestor Dois', email: 'dois@example.com', senha: 'senha-do-gestor', condominios: ['Residencial Aurora', 'Bela Vista'] });
    expect(gestor).toBe('criada');
    const { usuario, token } = await entrar('dois@example.com', 'senha-do-gestor');

    expect(await titulosVisiveis(usuario.id)).toEqual(['aurora-1', 'aurora-2', 'bela-1']);
    const me = await (await fetch(`${baseUrl}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${token}` } })).json();
    expect(me.condominios).toHaveLength(2);
  });

  it('dois gestores do mesmo condomínio enxergam os mesmos dados, e não os de outro condomínio', async () => {
    await provisionarGestor({ nome: 'Gestor A1', email: 'a1@example.com', senha: 'senha-do-gestor', condominios: ['Residencial Aurora'] });
    await provisionarGestor({ nome: 'Gestor A2', email: 'a2@example.com', senha: 'senha-do-gestor', condominios: ['Residencial Aurora'] });
    const a1 = await entrar('a1@example.com', 'senha-do-gestor');
    const a2 = await entrar('a2@example.com', 'senha-do-gestor');

    expect(await titulosVisiveis(a1.usuario.id)).toEqual(['aurora-1', 'aurora-2']);
    expect(await titulosVisiveis(a2.usuario.id)).toEqual(await titulosVisiveis(a1.usuario.id));
  });

  it('sem vínculo, não enxerga nada (falha fechada)', async () => {
    const orfao = await User.create({ nome: 'Sem vínculo', email: 'orfao@example.com', senhaHash: 'x', perfil: 'SOLICITANTE' });

    expect(await titulosVisiveis(orfao.id)).toEqual([]);
  });

  it('nenhuma rota pública lista condomínios', async () => {
    for (const caminho of ['/condominios', '/auth/condominios']) {
      const response = await fetch(`${baseUrl}/api/v1${caminho}`);
      expect([401, 404]).toContain(response.status);
      expect(await response.text()).not.toContain('Aurora');
    }
  });
});
