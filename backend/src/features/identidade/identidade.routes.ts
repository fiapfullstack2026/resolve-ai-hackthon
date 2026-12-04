import { Router } from 'express';
import { entradaInvalida, HttpError } from '../../shared/core/http-errors.js';
import { consumirTodas } from '../../shared/core/limite-tentativas.js';
import type { Acesso } from '../../shared/core/auth.js';
import { cadastroSchema, loginSchema } from './identidade.schemas.js';
import { autenticar, cadastrarSolicitante, ConviteInvalidoError } from './identidade.service.js';
import type { LimitadoresIdentidade } from './limites.js';
import type { ConfigSessao } from './token.js';

export function criarIdentidadeRouter(sessao: ConfigSessao, { autenticado }: Acesso, limites: LimitadoresIdentidade) {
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

  router.get('/auth/me', autenticado, (request, response) => {
    // `autenticado` garante o usuário; o toJSON omite o senhaHash.
    response.json(request.usuario?.toJSON());
  });

  return router;
}
