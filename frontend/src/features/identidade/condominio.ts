import type { Usuario } from './identidade.api';

/**
 * Texto do condomínio no menu: o nome para o solicitante e para o gestor de um condomínio só;
 * "N condomínios" para o gestor com mais de um. `undefined` se a conta não tem vínculo.
 */
export function rotuloDoCondominio(usuario: Pick<Usuario, 'condominio' | 'condominios'>) {
  if (usuario.condominio) return usuario.condominio.nome;
  const condominios = usuario.condominios ?? [];
  if (condominios.length === 1) return condominios[0].nome;
  return condominios.length > 1 ? `${condominios.length} condomínios` : undefined;
}
