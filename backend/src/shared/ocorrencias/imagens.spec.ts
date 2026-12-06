import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarArmazenamentoDeImagens, detectarTipoDeImagem } from './imagens.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

describe('detectarTipoDeImagem', () => {
  it.each([
    ['JPEG', JPEG, 'image/jpeg'],
    ['PNG', PNG, 'image/png'],
    ['WebP', WEBP, 'image/webp'],
  ])('reconhece %s pela assinatura', (_tipo, conteudo, esperado) => {
    expect(detectarTipoDeImagem(conteudo)).toBe(esperado);
  });

  it.each([
    ['texto com extensão de imagem', Buffer.from('não sou uma imagem')],
    ['PDF', Buffer.from('%PDF-1.7')],
    ['GIF', Buffer.from('GIF89a')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['RIFF que não é WebP (WAV)', Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WAVE')])],
    ['arquivo vazio', Buffer.alloc(0)],
    ['assinatura PNG incompleta', PNG.subarray(0, 4)],
  ])('recusa %s', (_caso, conteudo) => {
    expect(detectarTipoDeImagem(conteudo)).toBeNull();
  });
});

describe('criarArmazenamentoDeImagens', () => {
  let pasta: string;

  beforeEach(async () => {
    pasta = await mkdtemp(path.join(tmpdir(), 'resolve-ai-imagens-'));
  });

  afterEach(async () => {
    await rm(pasta, { recursive: true, force: true });
  });

  it('grava com um nome gerado e a extensão do tipo detectado, e localiza o arquivo pela referência', async () => {
    const imagens = criarArmazenamentoDeImagens(pasta);

    const referencia = await imagens.salvar(PNG, 'image/png');

    expect(referencia).toMatch(/^[0-9a-f-]{36}\.png$/);
    const caminho = await imagens.localizar(referencia);
    expect(caminho).toBe(path.join(pasta, referencia));
    expect(await readFile(caminho!)).toEqual(PNG);
  });

  it('cria a pasta quando ela ainda não existe', async () => {
    const imagens = criarArmazenamentoDeImagens(path.join(pasta, 'nova', 'sub'));

    const referencia = await imagens.salvar(JPEG, 'image/jpeg');

    expect(await imagens.localizar(referencia)).not.toBeNull();
  });

  it('gera nomes diferentes para imagens iguais', async () => {
    const imagens = criarArmazenamentoDeImagens(pasta);

    const [a, b] = await Promise.all([imagens.salvar(JPEG, 'image/jpeg'), imagens.salvar(JPEG, 'image/jpeg')]);

    expect(a).not.toBe(b);
    expect(await readdir(pasta)).toHaveLength(2);
  });

  it('não localiza referência fora do formato gerado, nem tentativa de sair da pasta', async () => {
    await writeFile(path.join(pasta, 'segredo.txt'), 'x');
    const imagens = criarArmazenamentoDeImagens(pasta);

    for (const referencia of ['segredo.txt', '../segredo.txt', '../../etc/passwd', '', `${'a'.repeat(36)}.png`]) {
      expect(await imagens.localizar(referencia)).toBeNull();
    }
  });

  it('não localiza referência válida cujo arquivo não existe', async () => {
    const imagens = criarArmazenamentoDeImagens(pasta);

    expect(await imagens.localizar('0b4d7f2c-1a2b-4c3d-8e9f-0a1b2c3d4e5f.jpg')).toBeNull();
  });

  it('remove o arquivo e não falha se ele já não existir', async () => {
    const imagens = criarArmazenamentoDeImagens(pasta);
    const referencia = await imagens.salvar(WEBP, 'image/webp');

    await imagens.remover(referencia);
    await expect(imagens.remover(referencia)).resolves.toBeUndefined();

    expect(await readdir(pasta)).toEqual([]);
  });
});
