import { z } from 'zod';

/** Categorias citadas no enunciado do Hackathon. A API aceita qualquer texto; a lista orienta o solicitante. */
export const CATEGORIAS = [
  'Iluminação',
  'Equipamentos quebrados',
  'Acessibilidade',
  'Limpeza',
  'Vazamentos',
  'Segurança',
  'Manutenção',
] as const;

// Espelha a validação da API (backend/src/shared/ocorrencias/imagens.ts). A API confere o conteúdo do arquivo e decide.
export const TIPOS_DE_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const TAMANHO_MAXIMO_IMAGEM = 5 * 1024 * 1024;

const obrigatorio = (mensagem: string) => z.string().trim().min(1, mensagem);

export const novaOcorrenciaSchema = z.object({
  titulo: obrigatorio('Informe um título.'),
  categoria: obrigatorio('Escolha uma categoria.'),
  localizacao: obrigatorio('Informe a localização.'),
  descricao: obrigatorio('Descreva o que aconteceu.'),
  // `null` enquanto nada foi escolhido; a saída validada é sempre um File.
  imagem: z.custom<File | null>((valor) => valor === null || valor instanceof File)
    .pipe(z.instanceof(File, { message: 'Escolha uma imagem.' })
      .refine((arquivo) => (TIPOS_DE_IMAGEM as readonly string[]).includes(arquivo.type), 'Use uma imagem JPEG, PNG ou WebP.')
      .refine((arquivo) => arquivo.size <= TAMANHO_MAXIMO_IMAGEM, 'A imagem deve ter até 5 MB.')),
});

export type NovaOcorrenciaForm = z.input<typeof novaOcorrenciaSchema>;
