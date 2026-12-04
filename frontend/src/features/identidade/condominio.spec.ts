import { describe, expect, it } from 'vitest';
import { rotuloDoCondominio } from './condominio';

const aurora = { id: '66ba0148295f73a3bbc12399', nome: 'Residencial Aurora' };
const bela = { id: '66ba0148295f73a3bbc12398', nome: 'Bela Vista' };

describe('rotuloDoCondominio', () => {
  it('mostra o nome do condomínio do solicitante', () => {
    expect(rotuloDoCondominio({ condominio: aurora })).toBe('Residencial Aurora');
  });

  it('mostra o nome quando o gestor tem um só condomínio', () => {
    expect(rotuloDoCondominio({ condominios: [aurora] })).toBe('Residencial Aurora');
  });

  it('resume em "N condomínios" quando o gestor tem mais de um', () => {
    expect(rotuloDoCondominio({ condominios: [aurora, bela] })).toBe('2 condomínios');
  });

  it('retorna undefined sem vínculo', () => {
    expect(rotuloDoCondominio({})).toBeUndefined();
    expect(rotuloDoCondominio({ condominios: [] })).toBeUndefined();
  });
});
