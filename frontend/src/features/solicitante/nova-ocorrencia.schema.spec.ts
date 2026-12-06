import { describe, expect, it } from 'vitest';
import { novaOcorrenciaSchema, TAMANHO_MAXIMO_IMAGEM } from './nova-ocorrencia.schema';

const imagem = (tipo = 'image/jpeg', tamanho = 1024) => new File([new Uint8Array(tamanho)], 'foto.jpg', { type: tipo });

const VALIDO = {
  titulo: 'Lâmpada queimada na garagem',
  categoria: 'Iluminação',
  localizacao: 'Garagem, subsolo 1',
  descricao: 'A lâmpada próxima à vaga 32 está queimada.',
  imagem: imagem(),
};

type Campo = keyof typeof VALIDO;

const erroEm = (dados: unknown, campo: Campo) => {
  const resultado = novaOcorrenciaSchema.safeParse(dados);
  return resultado.success ? undefined : resultado.error.flatten().fieldErrors[campo]?.[0];
};

describe('novaOcorrenciaSchema', () => {
  it('aceita o formulário completo e remove espaços nas pontas', () => {
    const resultado = novaOcorrenciaSchema.parse({ ...VALIDO, titulo: '  Lâmpada queimada na garagem  ' });

    expect(resultado.titulo).toBe('Lâmpada queimada na garagem');
    expect(resultado.imagem).toBe(VALIDO.imagem);
  });

  it.each([
    ['titulo', 'Informe um título.'],
    ['categoria', 'Escolha uma categoria.'],
    ['localizacao', 'Informe a localização.'],
    ['descricao', 'Descreva o que aconteceu.'],
  ] as const)('exige %s, mesmo com só espaços', (campo, mensagem) => {
    expect(erroEm({ ...VALIDO, [campo]: '' }, campo)).toBe(mensagem);
    expect(erroEm({ ...VALIDO, [campo]: '   ' }, campo)).toBe(mensagem);
  });

  it('exige a imagem', () => {
    expect(erroEm({ ...VALIDO, imagem: null }, 'imagem')).toBe('Escolha uma imagem.');
  });

  it.each(['image/png', 'image/webp'])('aceita %s', (tipo) => {
    expect(novaOcorrenciaSchema.safeParse({ ...VALIDO, imagem: imagem(tipo) }).success).toBe(true);
  });

  it.each(['application/pdf', 'image/gif', 'image/svg+xml', ''])('recusa o tipo %j', (tipo) => {
    expect(erroEm({ ...VALIDO, imagem: imagem(tipo) }, 'imagem')).toBe('Use uma imagem JPEG, PNG ou WebP.');
  });

  it('aceita até 5 MB e recusa acima disso', () => {
    expect(novaOcorrenciaSchema.safeParse({ ...VALIDO, imagem: imagem('image/jpeg', TAMANHO_MAXIMO_IMAGEM) }).success).toBe(true);
    expect(erroEm({ ...VALIDO, imagem: imagem('image/jpeg', TAMANHO_MAXIMO_IMAGEM + 1) }, 'imagem')).toBe('A imagem deve ter até 5 MB.');
  });
});
