import { Router } from 'express';
import { type Acesso, condominiosPermitidos } from '../../shared/core/auth.js';
import { acessoNegado, entradaInvalida, naoEncontrado } from '../../shared/core/http-errors.js';
import { notImplemented } from '../../shared/core/not-implemented.js';
import { type ArmazenamentoDeImagens, detectarTipoDeImagem, TIPOS_DE_IMAGEM } from '../../shared/ocorrencias/imagens.js';
import {
  buscarImagemVisivel, buscarOcorrenciaVisivel, criarOcorrencia, listarOcorrenciasVisiveis,
} from '../../shared/ocorrencias/ocorrencia.repository.js';
import { paraOcorrencia, paraResumo } from '../../shared/ocorrencias/ocorrencia.resposta.js';
import { novaOcorrencia, receberAbertura } from './abertura.js';
import { aberturaSchema, minhasOcorrenciasSchema, ocorrenciaIdSchema } from './solicitante.schemas.js';

/** Permissões conforme `x-perfis` do OpenAPI. */
export function criarSolicitanteRouter({ autenticado, comPerfil }: Acesso, imagens: ArmazenamentoDeImagens) {
  const router = Router();
  const soSolicitante = [autenticado, comPerfil('SOLICITANTE')];
  const ambos = [autenticado, comPerfil('SOLICITANTE', 'GESTOR')];

  // A sessão e o perfil são conferidos antes de ler o upload: quem não pode abrir ocorrência não envia arquivo.
  router.post('/ocorrencias', ...soSolicitante, receberAbertura, async (request, response) => {
    const entrada = aberturaSchema.safeParse(request.body);
    const arquivo = request.file;
    const tipo = arquivo ? detectarTipoDeImagem(arquivo.buffer) : null;
    if (!entrada.success || !arquivo || !tipo) throw entradaInvalida();

    // O condomínio vem da sessão, nunca do cliente. Conta sem vínculo (anterior aos convites) não abre ocorrência.
    const usuario = request.usuario!;
    const [condominioId] = condominiosPermitidos(usuario);
    if (!condominioId) throw acessoNegado();

    const referencia = await imagens.salvar(arquivo.buffer, tipo);
    try {
      const criada = await criarOcorrencia(novaOcorrencia(entrada.data, { solicitante: usuario._id, condominioId }, referencia));
      response.status(201).json(paraOcorrencia(criada));
    } catch (erro) {
      // Sem ocorrência gravada, o arquivo ficaria órfão no disco.
      await imagens.remover(referencia).catch(() => undefined);
      throw erro;
    }
  });

  // A visibilidade já limita o SOLICITANTE às ocorrências que ele abriu.
  router.get('/ocorrencias/minhas', ...soSolicitante, async (request, response) => {
    const entrada = minhasOcorrenciasSchema.safeParse(request.query);
    if (!entrada.success) throw entradaInvalida();

    const { page, limit } = entrada.data;
    const { items, total } = await listarOcorrenciasVisiveis(request.usuario!, { page, limit });
    response.json({ items: items.map(paraResumo), page, limit, total });
  });

  // Detalhe compartilhado: dono ou gestor do condomínio da ocorrência. Fora disso, 404, como se ela não existisse.
  router.get('/ocorrencias/:id', ...ambos, async (request, response) => {
    const entrada = ocorrenciaIdSchema.safeParse(request.params);
    if (!entrada.success) throw entradaInvalida();

    const ocorrencia = await buscarOcorrenciaVisivel(entrada.data.id, request.usuario!);
    if (!ocorrencia) throw naoEncontrado();
    response.json(paraOcorrencia(ocorrencia));
  });
  router.get('/ocorrencias/:id/historico', ambos, notImplemented);

  // Dono ou gestor do condomínio da ocorrência. Fora disso, 404, como se a ocorrência não existisse.
  router.get('/ocorrencias/:id/imagem', ...ambos, async (request, response) => {
    const entrada = ocorrenciaIdSchema.safeParse(request.params);
    if (!entrada.success) throw entradaInvalida();

    const referencia = await buscarImagemVisivel(entrada.data.id, request.usuario!);
    const caminho = referencia ? await imagens.localizar(referencia) : null;
    if (!caminho) throw naoEncontrado();

    const extensao = caminho.slice(caminho.lastIndexOf('.') + 1);
    const tipo = Object.entries(TIPOS_DE_IMAGEM).find(([, ext]) => ext === extensao)?.[0] ?? 'application/octet-stream';
    response.sendFile(caminho, {
      headers: {
        'Content-Type': tipo,
        // A imagem é privada: nenhum cache compartilhado deve guardá-la.
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });

  router.post('/ocorrencias/:id/comentarios', ambos, notImplemented);
  router.post('/ocorrencias/:id/avaliacao', soSolicitante, notImplemented);

  return router;
}
