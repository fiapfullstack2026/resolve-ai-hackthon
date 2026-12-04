import { Note } from './note';

/**
 * Aviso de excesso de tentativas (429). Texto fixo: o tempo que corre fica só no botão de envio, para o leitor
 * de tela não repetir a mensagem a cada segundo.
 */
export function AvisoLimite() {
  return <Note role="alert">Muitas tentativas. Aguarde o tempo indicado no botão para tentar de novo.</Note>;
}
