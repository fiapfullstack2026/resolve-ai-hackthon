import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Types } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { emitirToken } from '../../src/features/identidade/token.js';
import { User } from '../../src/features/identidade/user.model.js';
import { Ocorrencia } from '../../src/shared/ocorrencias/ocorrencia.model.js';
import { criarCondominioDeTeste } from './condominios.js';
import { LIMITES_TESTE, RECUPERACAO_TESTE, SESSAO_TESTE } from './config-teste.js';
import { conectarBancoDeTeste } from './mongo-test.js';

const ENTRADA_INVALIDA = { codigo: 'ENTRADA_INVALIDA', mensagem: 'Confira os dados enviados.' };
const NAO_ENCONTRADO = { codigo: 'NAO_ENCONTRADO', mensagem: 'Recurso não encontrado.' };
const CAMPOS_RESUMO = [
  'categoria', 'createdAt', 'descricao', 'id', 'imagemUrl', 'localizacao', 'prioridade', 'responsavel', 'solicitante',
  'status', 'titulo', 'updatedAt',
];
const CAMPOS_OCORRENCIA = [...CAMPOS_RESUMO, 'avaliacao', 'comentarios', 'historico', 'solucao'].sort();

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('conteudo-jpeg-de-teste')]);

type Quem = 'ana' | 'bruno' | 'carla' | 'semCondominio' | 'gestorAurora' | 'gestorBelaVista';
type Pagina = { items: { id: string; titulo: string; solicitante: string }[]; page: number; limit: number; total: number };

describe('consulta de ocorrências: GET /ocorrencias/minhas e GET /ocorrencias/{id}', () => {
  let server: Server;
  let baseUrl: string;
  let pastaUploads: string;
  let encerrarBanco: (() => Promise<void>) | undefined;
  const tokens = {} as Record<Quem, string>;
  const ids = {} as Record<Quem, string>;
  /** Ocorrências da Ana, na ordem em que foram abertas. */
  const daAna: string[] = [];
  let doBruno: string;
  let daCarla: string;
  /** Ocorrência da Ana já em atendimento, com histórico e comentários. */
  let emAtendimento: string;

  const get = (caminho: string, token?: string) => fetch(`${baseUrl}/api/v1${caminho}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const minhas = (query: string, token = tokens.ana) => get(`/ocorrencias/minhas${query}`, token);
  const detalhe = (id: string, token?: string) => get(`/ocorrencias/${id}`, token);

  /** Abre a ocorrência pela API, como o formulário da #7. */
  async function abrir(quem: Quem, titulo: string) {
    const form = new FormData();
    for (const [campo, valor] of Object.entries({ titulo, descricao: 'Descrição de teste.', categoria: 'Iluminação', localizacao: 'Bloco A' })) {
      form.append(campo, valor);
    }
    form.append('imagem', new Blob([new Uint8Array(JPEG)], { type: 'image/jpeg' }), 'foto.jpg');
    const response = await fetch(`${baseUrl}/api/v1/ocorrencias`, {
      method: 'POST', headers: { Authorization: `Bearer ${tokens[quem]}` }, body: form,
    });
    expect(response.status).toBe(201);
    return ((await response.json()) as { id: string }).id;
  }

  beforeAll(async () => {
    encerrarBanco = await conectarBancoDeTeste();
    await Promise.all([User.init(), Ocorrencia.init()]);
    const aurora = (await criarCondominioDeTeste('Residencial Aurora')).condominio._id;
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

    // Em sequência, para a ordem de abertura ser conhecida.
    for (const titulo of ['Primeira da Ana', 'Segunda da Ana', 'Terceira da Ana']) daAna.push(await abrir('ana', titulo));
    doBruno = await abrir('bruno', 'Do Bruno');
    daCarla = await abrir('carla', 'Da Carla');

    const criada = await Ocorrencia.create({
      titulo: 'Vazamento no corredor',
      descricao: 'Água escorrendo do teto.',
      categoria: 'Vazamentos',
      localizacao: 'Bloco B, 2º andar',
      imagem: '0b4d7f2c-1a2b-4c3d-8e9f-0a1b2c3d4e5f.jpg',
      prioridade: 'ALTA',
      status: 'EM_ATENDIMENTO',
      solicitante: usuarios.ana._id,
      condominioId: aurora,
      responsavel: usuarios.gestorAurora._id,
      comentarios: [{ texto: 'O vazamento aumentou à noite.', autor: usuarios.ana._id, dataHora: new Date('2026-11-24T21:10:00.000Z') }],
      historico: [
        {
          statusAnterior: 'ABERTA', novoStatus: 'EM_ANALISE', dataHora: new Date('2026-11-24T18:05:00.000Z'),
          usuarioResponsavel: usuarios.gestorAurora._id, observacao: 'Vistoria agendada',
        },
        {
          statusAnterior: 'EM_ANALISE', novoStatus: 'EM_ATENDIMENTO', dataHora: new Date('2026-11-25T09:40:00.000Z'),
          usuarioResponsavel: usuarios.gestorAurora._id, observacao: 'Equipe hidráulica acionada',
        },
      ],
    });
    emAtendimento = criada.id;
    daAna.push(emAtendimento);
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

  describe('GET /ocorrencias/minhas', () => {
    it('lista só as ocorrências da Ana, das mais recentes para as mais antigas, no schema PaginaOcorrencias', async () => {
      const response = await minhas('');

      expect(response.status).toBe(200);
      const pagina = await response.json() as Pagina;
      expect(Object.keys(pagina).sort()).toEqual(['items', 'limit', 'page', 'total']);
      expect(pagina).toMatchObject({ page: 1, limit: 20, total: 4 });
      expect(pagina.items.map((item) => item.id)).toEqual([...daAna].reverse());
      for (const item of pagina.items) {
        expect(Object.keys(item).sort()).toEqual(CAMPOS_RESUMO);
        expect(item.solicitante).toBe(ids.ana);
      }
    });

    it('pagina com page e limit, mantendo o total sem paginação', async () => {
      const paginas = [];
      for (const page of [1, 2, 3]) {
        const response = await minhas(`?page=${page}&limit=3`);
        expect(response.status).toBe(200);
        paginas.push(await response.json() as Pagina);
      }

      expect(paginas.map(({ page, limit, total }) => ({ page, limit, total }))).toEqual([
        { page: 1, limit: 3, total: 4 }, { page: 2, limit: 3, total: 4 }, { page: 3, limit: 3, total: 4 },
      ]);
      expect(paginas.map((pagina) => pagina.items.length)).toEqual([3, 1, 0]);
      // Nenhuma ocorrência se repete ou some entre as páginas.
      expect(paginas.flatMap((pagina) => pagina.items.map((item) => item.id))).toEqual([...daAna].reverse());
    });

    it('devolve página vazia, sem erro, quando a página está muito além do fim', async () => {
      const response = await minhas('?page=100000000000000000000');

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ items: [], total: 4 });
    });

    it('não mistura ocorrências de outros solicitantes', async () => {
      const bruno = await (await minhas('', tokens.bruno)).json() as Pagina;
      const carla = await (await minhas('', tokens.carla)).json() as Pagina;

      expect(bruno).toMatchObject({ total: 1, items: [{ id: doBruno }] });
      expect(carla).toMatchObject({ total: 1, items: [{ id: daCarla }] });
    });

    it('devolve lista vazia ao solicitante sem condomínio vinculado', async () => {
      const response = await minhas('', tokens.semCondominio);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ items: [], page: 1, limit: 20, total: 0 });
    });

    it.each([
      ['page zero', '?page=0'],
      ['page não numérica', '?page=abc'],
      ['limit fracionário', '?limit=2.5'],
      ['parâmetro fora do contrato', '?status=ABERTA'],
    ])('responde 400 para %s', async (_caso, query) => {
      const response = await minhas(query);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(ENTRADA_INVALIDA);
    });

    it('responde 401 sem token e 403 ao gestor, que usa a lista de gestão', async () => {
      expect((await get('/ocorrencias/minhas')).status).toBe(401);
      expect((await minhas('', tokens.gestorAurora)).status).toBe(403);
    });
  });

  describe('GET /ocorrencias/{id}', () => {
    it('entrega ao dono o detalhe no schema Ocorrencia, com histórico, comentários e a URL autorizada da imagem', async () => {
      const response = await detalhe(emAtendimento, tokens.ana);

      expect(response.status).toBe(200);
      const ocorrencia = await response.json();
      expect(Object.keys(ocorrencia).sort()).toEqual(CAMPOS_OCORRENCIA);
      expect(ocorrencia).toMatchObject({
        id: emAtendimento,
        titulo: 'Vazamento no corredor',
        status: 'EM_ATENDIMENTO',
        prioridade: 'ALTA',
        solicitante: ids.ana,
        responsavel: ids.gestorAurora,
        imagemUrl: `/api/v1/ocorrencias/${emAtendimento}/imagem`,
        solucao: null,
        avaliacao: null,
        comentarios: [{ texto: 'O vazamento aumentou à noite.', autor: ids.ana, dataHora: '2026-11-24T21:10:00.000Z' }],
        historico: [
          {
            statusAnterior: 'ABERTA', novoStatus: 'EM_ANALISE', dataHora: '2026-11-24T18:05:00.000Z',
            usuarioResponsavel: ids.gestorAurora, observacao: 'Vistoria agendada',
          },
          {
            statusAnterior: 'EM_ANALISE', novoStatus: 'EM_ATENDIMENTO', dataHora: '2026-11-25T09:40:00.000Z',
            usuarioResponsavel: ids.gestorAurora, observacao: 'Equipe hidráulica acionada',
          },
        ],
      });
      expect(ocorrencia.comentarios[0].id).toMatch(/^[a-f\d]{24}$/);
      const texto = JSON.stringify(ocorrencia);
      expect(texto).not.toContain('condominioId');
      expect(texto).not.toContain('0b4d7f2c-1a2b-4c3d-8e9f-0a1b2c3d4e5f');
    });

    it('entrega o detalhe de uma ocorrência recém-aberta pela API, com histórico vazio', async () => {
      const response = await detalhe(daAna[0], tokens.ana);

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ id: daAna[0], status: 'ABERTA', prioridade: 'MEDIA', historico: [], comentarios: [] });
    });

    it('entrega ao gestor do condomínio o detalhe de ocorrências de qualquer solicitante', async () => {
      for (const id of [emAtendimento, doBruno]) {
        const response = await detalhe(id, tokens.gestorAurora);
        expect(response.status).toBe(200);
        expect((await response.json()).id).toBe(id);
      }
    });

    it.each([
      ['outro solicitante do mesmo condomínio', 'bruno'],
      ['solicitante de outro condomínio', 'carla'],
      ['gestor de outro condomínio', 'gestorBelaVista'],
      ['solicitante sem condomínio', 'semCondominio'],
    ] as const)('responde 404 ao %s, como se a ocorrência não existisse', async (_caso, quem) => {
      const response = await detalhe(emAtendimento, tokens[quem]);

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual(NAO_ENCONTRADO);
    });

    it('responde 400 para id malformado, 404 para id sem ocorrência e 401 sem token', async () => {
      const malformado = await detalhe('nao-e-um-id', tokens.ana);
      expect(malformado.status).toBe(400);
      expect(await malformado.json()).toEqual(ENTRADA_INVALIDA);

      expect((await detalhe(new Types.ObjectId().toString(), tokens.ana)).status).toBe(404);
      expect((await detalhe(emAtendimento)).status).toBe(401);
    });
  });
});
