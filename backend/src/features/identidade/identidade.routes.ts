import { Router } from 'express';
import { entradaInvalida, HttpError } from '../../shared/core/http-errors.js';
import { consumirTodas } from '../../shared/core/limite-tentativas.js';
import type { Acesso } from '../../shared/core/auth.js';
import { cadastroSchema, esqueciSenhaSchema, loginSchema, redefinirSenhaSchema } from './identidade.schemas.js';
import {
  autenticar, cadastrarSolicitante, type ConfigRecuperacao, ConviteInvalidoError, redefinirSenha, solicitarRedefinicaoDeSenha,
} from './identidade.service.js';
import type { LimitadoresIdentidade } from './limites.js';
import type { ConfigSessao } from './token.js';

export function criarIdentidadeRouter(
  sessao: ConfigSessao,
  { autenticado }: Acesso,
  limites: LimitadoresIdentidade,
  recuperacao: ConfigRecuperacao,
) {
  const router = Router();

  router.post('/auth/cadastro', async (request, response) => {
    const entrada = cadastroSchema.safeParse(request.body);
    if (!entrada.success) throw entradaInvalida();

    // O limite é conferido antes de qualquer consulta ao banco ou bcrypt. O IP vem de `request.ip`, que respeita
    // `trust proxy`, nunca de um campo do cliente.
    const ip = request.ip ?? 'desconhecido';
    consumirTodas([
      { limitador: limites.cadastroPorIp, chave: ip },
      { limitador: limites.conviteInvalidoPorIp, chave: ip },
    ]);
    try {
      const usuario = await cadastrarSolicitante(entrada.data);
      response.status(201).json(usuario.toJSON());
    } catch (error) {
      // Só convite inválido gasta a cota de convites; e-mail repetido ou falha interna não são tentativa de adivinhar.
      if (!(error instanceof ConviteInvalidoError)) limites.conviteInvalidoPorIp.devolver(ip);
      throw error;
    }
    limites.conviteInvalidoPorIp.devolver(ip);
  });

  router.post('/auth/login', async (request, response) => {
    const entrada = loginSchema.safeParse(request.body);
    if (!entrada.success) throw entradaInvalida();

    // A tentativa é contada antes do bcrypt, por e-mail (existente ou não) e por IP, para que requisições
    // simultâneas não passem todas pela checagem. Sucesso zera o e-mail e devolve a tentativa do IP.
    const { email } = entrada.data;
    const ip = request.ip ?? 'desconhecido';
    consumirTodas([
      { limitador: limites.loginPorEmail, chave: email },
      { limitador: limites.loginPorIp, chave: ip },
    ]);
    let resultado: Awaited<ReturnType<typeof autenticar>>;
    try {
      resultado = await autenticar(entrada.data, sessao);
    } catch (error) {
      // Falha interna (banco fora do ar) não é tentativa errada do usuário; credencial recusada continua contada.
      if (!(error instanceof HttpError)) {
        limites.loginPorEmail.devolver(email);
        limites.loginPorIp.devolver(ip);
      }
      throw error;
    }
    limites.loginPorEmail.limpar(email);
    limites.loginPorIp.devolver(ip);
    response.json({ token: resultado.token, usuario: resultado.usuario.toJSON() });
  });

  router.post('/auth/esqueci-senha', (request, response) => {
    const entrada = esqueciSenhaSchema.safeParse(request.body);
    if (!entrada.success) throw entradaInvalida();

    // E-mail existente ou não, a contagem e a resposta são as mesmas.
    const { email } = entrada.data;
    consumirTodas([
      { limitador: limites.recuperacaoPorEmail, chave: email },
      { limitador: limites.recuperacaoPorIp, chave: request.ip ?? 'desconhecido' },
    ]);

    // Responde antes de consultar o banco e enviar o e-mail: o tempo de resposta não revela se a conta existe.
    response.status(202).end();
    solicitarRedefinicaoDeSenha(email, recuperacao).catch(() => {
      // Sem e-mail, token nem detalhes do erro no log.
      console.error('Falha ao processar o pedido de redefinição de senha.');
    });
  });

  router.post('/auth/redefinir-senha', async (request, response) => {
    const entrada = redefinirSenhaSchema.safeParse(request.body);
    if (!entrada.success) throw entradaInvalida();

    consumirTodas([{ limitador: limites.redefinicaoPorIp, chave: request.ip ?? 'desconhecido' }]);
    await redefinirSenha(entrada.data);
    response.status(204).end();
  });

  router.get('/auth/me', autenticado, (request, response) => {
    // `autenticado` garante o usuário; o toJSON omite o senhaHash.
    response.json(request.usuario?.toJSON());
  });

  return router;
}
