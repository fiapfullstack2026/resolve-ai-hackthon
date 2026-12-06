import { once } from 'node:events';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Types } from 'mongoose';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { emitirToken } from '../../src/features/identidade/token.js';
import { User } from '../../src/features/identidade/user.model.js';
import { Ocorrencia } from '../../src/shared/ocorrencias/ocorrencia.model.js';
import { criarCondominioDeTeste } from './condominios.js';
import { LIMITES_TESTE, RECUPERACAO_TESTE, SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

const ENTRADA_INVALIDA = { codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' };
const NAO_ENCONTRADO = { codigo: 'NAO_ENCONTRADO', mensagem: 'Recurso não encontrado.' };
const CAMPOS_OCORRENCIA = [
  'avaliacao', 'categoria', 'comentarios', 'createdAt', 'descricao', 'historico', 'id', 'imagemUrl', 'localizacao',
  'prioridade', 'responsavel', 'solicitante', 'solucao', 'status', 'titulo', 'updatedAt',
];

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('conteudo-jpeg-de-teste')]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('conteudo-png')]);
const CAMPOS = {
  titulo: 'Lâmpada apagada',
  descricao: 'A luminária da entrada está apagada.',
  categoria: 'Iluminação',
  localizacao: 'Bloco A, entrada',
};

type Quem = 'ana' | 'bruno' | 'carla' | 'semCondominio' | 'gestorAurora' | 'gestorBelaVista';

/** Monta o multipart da abertura como o navegador envia (FormData). */
function multipart({ campos = CAMPOS as Record<string, string>, imagem = JPEG as Buffer | null, nome = 'foto.jpg', tipo = 'image/jpeg', campoArquivo = 'imagem' } = {}) {
  const form = new FormData();
  for (const [campo, valor] of Object.entries(campos)) form.append(campo, valor);
  if (imagem) form.append(campoArquivo, new Blob([new Uint8Array(imagem)], { type: tipo }), nome);
  return form;
}

describe('abertura de ocorrência: POST /ocorrencias e GET /ocorrencias/{id}/imagem', () => {
  let server: Server;
  let baseUrl: string;
  let pastaUploads: string;
  let encerrarBanco: (() => Promise<void>) | undefined;
  let aurora: Types.ObjectId;
  const tokens = {} as Record<Quem, string>;
  const ids = {} as Record<Quem, string>;

  /** `token: null` envia sem Authorization. */
  const abrir = (corpo: FormData | string, token: string | null = tokens.ana, headers: Record<string, string> = {}) =>
    fetch(`${baseUrl}/api/v1/ocorrencias`, {
      method: 'POST',
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...headers },
      body: corpo,
    });
  const imagemDe = (id: string, token?: string) => fetch(`${baseUrl}/api/v1/ocorrencias/${id}/imagem`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const arquivos = () => readdir(pastaUploads).catch(() => [] as string[]);
  const abrirComSucesso = async (imagem = JPEG) => {
    const response = await abrir(multipart({ imagem }));
    expect(response.status).toBe(201);
    return (await response.json()) as { id: string; imagemUrl: string };
  };

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await Promise.all([User.init(), Ocorrencia.init()]);
    aurora = (await criarCondominioDeTeste('Residencial Aurora')).condominio._id;
    const belaVista = (await criarCondominioDeTeste('Bela Vista')).condominio._id;

    const solicitante = (nome: string, condominioId?: Types.ObjectId) => User.create({
      nome, email: `${nome.toLowerCase()}@example.com`, senhaHash: 'hash-de-teste', perfil: 'SOLICITANTE', condominioId, bloco: 'A', apartamento: '101',
    });
    const gestor = (nome: string, condominios: Types.ObjectId[]) => User.create({
      nome, email: `${nome.toLowerCase()}@example.com`, senhaHash: 'hash-de-teste', perfil: 'GESTOR', condominios,
    });
    const usuarios = {
      ana: await solicitante('Ana', aurora),
      bruno: await solicitante('Bruno', aurora),
      carla: await solicitante('Carla', belaVista),
      // Conta anterior aos convites: solicitante sem condomínio vinculado.
      semCondominio: await solicitante('Antiga'),
      gestorAurora: await gestor('GestorAurora', [aurora]),
      gestorBelaVista: await gestor('GestorBelaVista', [belaVista]),
    };
    for (const [quem, usuario] of Object.entries(usuarios) as [Quem, typeof usuarios.ana][]) {
      ids[quem] = usuario.id;
      tokens[quem] = emitirToken({ id: usuario.id, perfil: usuario.perfil }, SESSAO_TESTE);
    }

    pastaUploads = await mkdtemp(path.join(tmpdir(), 'resolve-ai-uploads-'));
    server = createApp('http://localhost:5173', SESSAO_TESTE, LIMITES_TESTE, RECUPERACAO_TESTE, { uploadDir: pastaUploads })
      .listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Não foi possível determinar a porta da API de teste.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    await encerrarBanco?.();
    if (pastaUploads) await rm(pastaUploads, { recursive: true, force: true });
  });

  describe('POST /ocorrencias', () => {
    it('abre a ocorrência com imagem e devolve 201 no schema Ocorrencia, com os valores iniciais', async () => {
      const response = await abrir(multipart());

      expect(response.status).toBe(201);
      const ocorrencia = await response.json();
      expect(Object.keys(ocorrencia).sort()).toEqual(CAMPOS_OCORRENCIA);
      expect(ocorrencia).toMatchObject({
        ...CAMPOS,
        status: 'ABERTA',
        prioridade: 'MEDIA',
        responsavel: null,
        solucao: null,
        avaliacao: null,
        comentarios: [],
        historico: [],
        solicitante: ids.ana,
        imagemUrl: `/api/v1/ocorrencias/${ocorrencia.id}/imagem`,
      });
    });

    it('grava a referência interna e o condomínio da sessão, sem expô-los, e guarda o arquivo enviado', async () => {
      const { id } = await abrirComSucesso();

      const gravada = await Ocorrencia.findById(id).select('+imagem').lean().orFail();
      expect(gravada.condominioId.equals(aurora)).toBe(true);
      expect(gravada.imagem).toMatch(/^[0-9a-f-]{36}\.jpg$/);
      expect(await readFile(path.join(pastaUploads, gravada.imagem))).toEqual(JPEG);
    });

    it('detecta o tipo pelo conteúdo: um PNG enviado com nome .jpg é gravado como PNG', async () => {
      const response = await abrir(multipart({ imagem: PNG, nome: 'foto.jpg', tipo: 'image/jpeg' }));
      const { id } = await response.json();

      const gravada = await Ocorrencia.findById(id).select('+imagem').lean().orFail();
      expect(gravada.imagem).toMatch(/\.png$/);
    });

    describe('entrada inválida: 400 sem gravar ocorrência nem arquivo', () => {
      const casos: [string, () => FormData | string, Record<string, string>?][] = [
        ['imagem ausente', () => multipart({ imagem: null })],
        ['arquivo que não é imagem, com nome e tipo de imagem', () => multipart({ imagem: Buffer.from('não sou uma imagem'), nome: 'foto.jpg' })],
        ['SVG', () => multipart({ imagem: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), nome: 'a.svg', tipo: 'image/svg+xml' })],
        ['imagem acima de 5 MB', () => multipart({ imagem: Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]) })],
        ['arquivo em outro campo', () => multipart({ campoArquivo: 'foto' })],
        ['título ausente', () => multipart({ campos: { descricao: 'x', categoria: 'x', localizacao: 'x' } })],
        ['campo em branco', () => multipart({ campos: { ...CAMPOS, localizacao: '   ' } })],
        ['campo que a API define sozinha', () => multipart({ campos: { ...CAMPOS, status: 'RESOLVIDA' } })],
        ['corpo JSON em vez de multipart', () => JSON.stringify(CAMPOS), { 'Content-Type': 'application/json' }],
        ['multipart malformado', () => '--x\r\nlixo', { 'Content-Type': 'multipart/form-data; boundary=x' }],
      ];

      it.each(casos)('%s', async (_caso, corpo, headers) => {
        const ocorrenciasAntes = await Ocorrencia.countDocuments();
        const arquivosAntes = (await arquivos()).length;

        const response = await abrir(corpo(), tokens.ana, headers);

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual(ENTRADA_INVALIDA);
        expect(await Ocorrencia.countDocuments()).toBe(ocorrenciasAntes);
        expect(await arquivos()).toHaveLength(arquivosAntes);
      });

      it('aceita imagem de exatamente 5 MB', async () => {
        const imagem = Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024 - JPEG.length)]);

        expect((await abrir(multipart({ imagem }))).status).toBe(201);
      });
    });

    it('remove o arquivo enviado quando a gravação da ocorrência falha', async () => {
      const arquivosAntes = (await arquivos()).sort();
      vi.spyOn(Ocorrencia, 'create').mockRejectedValueOnce(new Error('banco indisponível'));
      vi.spyOn(console, 'error').mockImplementation(() => undefined);

      const response = await abrir(multipart());

      expect(response.status).toBe(500);
      expect((await arquivos()).sort()).toEqual(arquivosAntes);
    });

    it('responde 401 sem token, sem gravar arquivo', async () => {
      const arquivosAntes = (await arquivos()).length;

      const response = await abrir(multipart(), null);

      expect(response.status).toBe(401);
      expect(await arquivos()).toHaveLength(arquivosAntes);
    });

    it('responde 403 ao gestor, que não abre ocorrências', async () => {
      expect((await abrir(multipart(), tokens.gestorAurora)).status).toBe(403);
    });

    it('responde 403 ao solicitante sem condomínio vinculado, sem gravar arquivo', async () => {
      const arquivosAntes = (await arquivos()).length;

      const response = await abrir(multipart(), tokens.semCondominio);

      expect(response.status).toBe(403);
      expect(await arquivos()).toHaveLength(arquivosAntes);
    });
  });

  describe('GET /ocorrencias/{id}/imagem', () => {
    it('entrega a imagem ao dono, com o tipo detectado e sem cache compartilhado', async () => {
      const { id } = await abrirComSucesso(PNG);

      const response = await imagemDe(id, tokens.ana);

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/png');
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(Buffer.from(await response.arrayBuffer())).toEqual(PNG);
    });

    it('entrega a imagem ao gestor do condomínio da ocorrência', async () => {
      const { id } = await abrirComSucesso();

      const response = await imagemDe(id, tokens.gestorAurora);

      expect(response.status).toBe(200);
      expect(Buffer.from(await response.arrayBuffer())).toEqual(JPEG);
    });

    it.each([
      ['outro solicitante do mesmo condomínio', 'bruno'],
      ['solicitante de outro condomínio', 'carla'],
      ['gestor de outro condomínio', 'gestorBelaVista'],
    ] as const)('responde 404 ao %s, como se a ocorrência não existisse', async (_caso, quem) => {
      const { id } = await abrirComSucesso();

      const response = await imagemDe(id, tokens[quem]);

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual(NAO_ENCONTRADO);
    });

    it('responde 401 sem token', async () => {
      const { id } = await abrirComSucesso();

      expect((await imagemDe(id)).status).toBe(401);
    });

    it('responde 400 para id malformado e 404 para id sem ocorrência', async () => {
      expect((await imagemDe('nao-e-um-id', tokens.ana)).status).toBe(400);
      expect((await imagemDe('66ba0148295f73a3bbc12399', tokens.ana)).status).toBe(404);
    });

    it('responde 404 quando o arquivo não está mais no disco', async () => {
      const { id } = await abrirComSucesso();
      const { imagem } = await Ocorrencia.findById(id).select('+imagem').lean().orFail();
      await rm(path.join(pastaUploads, imagem));

      const response = await imagemDe(id, tokens.ana);

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual(NAO_ENCONTRADO);
    });
  });
});
