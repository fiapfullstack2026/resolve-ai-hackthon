import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashConvite } from './convite.js';
import { provisionarCondominio } from './provisionar-condominio.js';

const { buscarCondominioPorNome, criarCondominio, trocarConvite } = vi.hoisted(() => ({
  buscarCondominioPorNome: vi.fn(), criarCondominio: vi.fn(), trocarConvite: vi.fn(),
}));
vi.mock('./condominio.repository.js', () => ({ buscarCondominioPorNome, criarCondominio, trocarConvite }));

describe('provisionarCondominio', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('cria o condomínio, grava só o hash do convite e devolve o código uma vez', async () => {
    buscarCondominioPorNome.mockResolvedValue(null);

    const resultado = await provisionarCondominio({ nome: 'Aurora', rotacionar: false });

    expect(resultado.resultado).toBe('criado');
    const codigo = (resultado as { codigo: string }).codigo;
    expect(criarCondominio).toHaveBeenCalledWith({ nome: 'Aurora', conviteHash: hashConvite(codigo) });
    expect(JSON.stringify(criarCondominio.mock.calls)).not.toContain(codigo);
  });

  it('preserva o condomínio existente sem gerar nem exibir convite', async () => {
    buscarCondominioPorNome.mockResolvedValue({ _id: 'id' });

    await expect(provisionarCondominio({ nome: 'Aurora', rotacionar: false })).resolves.toEqual({ resultado: 'preservado' });
    expect(criarCondominio).not.toHaveBeenCalled();
    expect(trocarConvite).not.toHaveBeenCalled();
  });

  it('rotaciona o convite do condomínio existente e devolve o novo código', async () => {
    buscarCondominioPorNome.mockResolvedValue({ _id: 'id' });

    const resultado = await provisionarCondominio({ nome: 'Aurora', rotacionar: true });

    expect(resultado.resultado).toBe('convite-rotacionado');
    const codigo = (resultado as { codigo: string }).codigo;
    expect(trocarConvite).toHaveBeenCalledWith('id', hashConvite(codigo));
    expect(criarCondominio).not.toHaveBeenCalled();
  });

  it('rotacionar um condomínio inexistente apenas o cria', async () => {
    buscarCondominioPorNome.mockResolvedValue(null);

    await expect(provisionarCondominio({ nome: 'Aurora', rotacionar: true })).resolves.toMatchObject({ resultado: 'criado' });
  });
});
