import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { type ConfigSessao, emitirToken, verificarToken } from './token.js';

const config: ConfigSessao = { jwtSecret: 'segredo-de-teste-com-pelo-menos-32-caracteres', jwtExpiresIn: '1h' };
const usuario = { id: '66ba0148295f73a3bbc12301', perfil: 'SOLICITANTE' } as const;

describe('emitirToken', () => {
  it('assina um JWT HS256 com id do usuário em sub e o perfil', () => {
    const token = emitirToken(usuario, config);

    const { header } = jwt.decode(token, { complete: true }) ?? {};
    expect(header?.alg).toBe('HS256');
    expect(jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }))
      .toMatchObject({ sub: usuario.id, perfil: 'SOLICITANTE' });
  });

  it('respeita a duração configurada', () => {
    const payload = jwt.decode(emitirToken(usuario, { ...config, jwtExpiresIn: '15m' })) as jwt.JwtPayload;

    expect(payload.exp! - payload.iat!).toBe(15 * 60);
  });

  it('emite o perfil GESTOR', () => {
    const payload = jwt.decode(emitirToken({ ...usuario, perfil: 'GESTOR' }, config)) as jwt.JwtPayload;

    expect(payload.perfil).toBe('GESTOR');
  });

  it('não é aceito com outro segredo', () => {
    const token = emitirToken(usuario, config);

    expect(() => jwt.verify(token, 'outro-segredo-com-pelo-menos-32-caracteres!!')).toThrow();
  });

  it('não contém senha nem hash', () => {
    const token = emitirToken(usuario, config);

    expect(Object.keys(jwt.decode(token) as object).sort()).toEqual(['exp', 'iat', 'perfil', 'sub']);
  });
});

describe('verificarToken', () => {
  it('devolve id e perfil de um token válido', () => {
    expect(verificarToken(emitirToken(usuario, config), config)).toEqual({ id: usuario.id, perfil: 'SOLICITANTE', emitidoEm: expect.any(Number) });
  });

  it('rejeita lixo, outro segredo e token expirado', () => {
    expect(verificarToken('nao-e-um-jwt', config)).toBeNull();
    expect(verificarToken(emitirToken(usuario, config), { ...config, jwtSecret: 'outro-segredo-com-pelo-menos-32-caracteres' })).toBeNull();
    expect(verificarToken(jwt.sign({ perfil: 'GESTOR' }, config.jwtSecret, { subject: usuario.id, expiresIn: -10 }), config)).toBeNull();
  });

  it('rejeita algoritmo diferente de HS256 e o token sem assinatura', () => {
    const hs512 = jwt.sign({ perfil: 'GESTOR' }, config.jwtSecret, { algorithm: 'HS512', subject: usuario.id });
    const semAssinatura = jwt.sign({ perfil: 'GESTOR' }, '', { algorithm: 'none', subject: usuario.id });

    expect(verificarToken(hs512, config)).toBeNull();
    expect(verificarToken(semAssinatura, config)).toBeNull();
  });

  it('rejeita token sem sub ou com perfil desconhecido', () => {
    expect(verificarToken(jwt.sign({ perfil: 'GESTOR' }, config.jwtSecret), config)).toBeNull();
    expect(verificarToken(jwt.sign({ perfil: 'ADMIN' }, config.jwtSecret, { subject: usuario.id }), config)).toBeNull();
  });
});
