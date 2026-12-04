import { once } from 'node:events';
import type { Server } from 'node:http';
import bcrypt from 'bcrypt';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { provisionarCondominio } from '../../src/features/identidade/provisionar-condominio.js';
import { User } from '../../src/features/identidade/user.model.js';
import { criarCondominioDeTeste } from './condominios.js';
import { LIMITES_TESTE, RECUPERACAO_TESTE, SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

describe('POST /api/v1/auth/cadastro', () => {
  let server: Server;
  let url: string;
  let encerrarBanco: (() => Promise<void>) | undefined;
  let aurora: Awaited<ReturnType<typeof criarCondominioDeTeste>>;
  let belaVista: Awaited<ReturnType<typeof criarCondominioDeTeste>>;

  const cadastrar = (body: unknown) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await User.init();
    aurora = await criarCondominioDeTeste('Residencial Aurora');
    belaVista = await criarCondominioDeTeste('Bela Vista');
    server = createApp('http://localhost:5173', SESSAO_TESTE, LIMITES_TESTE, RECUPERACAO_TESTE).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Não foi possível determinar a porta da API de teste.');
    }
    url = `http://127.0.0.1:${address.port}/api/v1/auth/cadastro`;
  });

  afterAll(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    await encerrarBanco?.();
  });

  it('cria uma conta SOLICITANTE vinculada ao condomínio do convite, guarda o hash e não expõe a senha', async () => {
    const response = await cadastrar({
      nome: ' Ana Silva ', email: ' ANA@Example.com ', codigoConvite: ` ${aurora.codigo} `, bloco: ' B ', apartamento: ' 204 ', senha: 'senha-segura',
    });

    expect(response.status).toBe(201);
    const corpo = await response.json();
    expect(Object.keys(corpo).sort()).toEqual(['apartamento', 'bloco', 'condominio', 'createdAt', 'email', 'id', 'nome', 'perfil', 'updatedAt']);
    expect(corpo).toMatchObject({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      nome: 'Ana Silva',
      email: 'ana@example.com',
      condominio: { id: aurora.id, nome: 'Residencial Aurora' },
      bloco: 'B',
      apartamento: '204',
      perfil: 'SOLICITANTE',
    });
    expect(Object.keys(corpo.condominio).sort()).toEqual(['id', 'nome']);
    expect(JSON.stringify(corpo)).not.toMatch(/senha|convite/i);

    const salvo = await User.findById(corpo.id).select('+senhaHash').orFail();
    expect(String(salvo.condominioId)).toBe(aurora.id);
    expect(salvo.condominios).toBeUndefined();
    expect(salvo.senhaHash).not.toBe('senha-segura');
    await expect(bcrypt.compare('senha-segura', salvo.senhaHash)).resolves.toBe(true);
  });

  it('cada convite leva ao seu condomínio', async () => {
    const response = await cadastrar({
      nome: 'Caio', email: 'caio@example.com', codigoConvite: belaVista.codigo, bloco: 'D', apartamento: '9', senha: 'senha-segura',
    });

    expect(response.status).toBe(201);
    expect((await response.json()).condominio).toEqual({ id: belaVista.id, nome: 'Bela Vista' });
  });

  it('retorna 409 para e-mail já cadastrado com convite válido, mesmo com outra caixa', async () => {
    const response = await cadastrar({
      nome: 'Outra Ana', email: 'Ana@EXAMPLE.com', codigoConvite: belaVista.codigo, bloco: 'C', apartamento: '101', senha: 'outra-senha',
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ codigo: 'CONFLITO', mensagem: 'Já existe uma conta com este e-mail.' });
    expect(await User.countDocuments({ email: 'ana@example.com' })).toBe(1);
  });

  const bia = { nome: 'Bia', email: 'bia@example.com', bloco: 'A', apartamento: '12', senha: 'senha-segura' };
  const ENTRADA_INVALIDA = { codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' };

  it('retorna o mesmo 400 genérico para convite inexistente, sem revelar condomínios nem e-mails', async () => {
    const inexistente = await cadastrar({ ...bia, codigoConvite: 'convite-que-nao-existe' });
    // E-mail que já existe, mas sem convite válido: continua 400, não 409.
    const comEmailExistente = await cadastrar({ ...bia, email: 'ana@example.com', codigoConvite: 'convite-que-nao-existe' });

    for (const response of [inexistente, comEmailExistente]) {
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(ENTRADA_INVALIDA);
    }
    expect(await User.exists({ email: 'bia@example.com' })).toBeNull();
  });

  it('não aceita convite revogado: depois da rotação, o código antigo falha e o novo vale', async () => {
    const rotacao = await provisionarCondominio({ nome: 'Bela Vista', rotacionar: true });
    if (rotacao.resultado !== 'convite-rotacionado') throw new Error('Rotação não ocorreu.');

    // E-mail próprio: este teste cria uma conta, e os casos de 400 abaixo esperam que o e-mail da Bia não exista.
    const revogado = { ...bia, email: 'revogado@example.com' };
    const antigo = await cadastrar({ ...revogado, codigoConvite: belaVista.codigo });
    expect(antigo.status).toBe(400);
    expect(await antigo.json()).toEqual(ENTRADA_INVALIDA);

    const novo = await cadastrar({ ...revogado, codigoConvite: rotacao.codigo });
    expect(novo.status).toBe(201);
    expect((await novo.json()).condominio.nome).toBe('Bela Vista');
  });

  it.each([
    ['senha curta', { senha: '1234567' }],
    ['senha acima de 72 bytes', { senha: 'a'.repeat(73) }],
    ['convite ausente', { codigoConvite: undefined }],
    ['convite em branco', { codigoConvite: '   ' }],
    ['convite acima de 128 caracteres', { codigoConvite: 'x'.repeat(129) }],
    ['condomínio enviado pelo cliente', { condominio: 'Residencial Aurora' }],
    ['condominioId enviado pelo cliente', { condominioId: '66ba0148295f73a3bbc12399' }],
    ['bloco em branco', { bloco: '   ' }],
    ['apartamento acima de 20 caracteres', { apartamento: 'x'.repeat(21) }],
    ['e-mail inválido', { email: 'bia' }],
    ['perfil enviado pelo cliente', { perfil: 'GESTOR' }],
  ])('retorna 400 para %s sem persistir', async (_caso, alteracao) => {
    const response = await cadastrar({ ...bia, codigoConvite: aurora.codigo, ...alteracao });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(ENTRADA_INVALIDA);
    expect(await User.exists({ email: 'bia@example.com' })).toBeNull();
  });

  it('retorna 400 para JSON malformado', async () => {
    const response = await cadastrar('{"nome": ');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(ENTRADA_INVALIDA);
  });
});
