import { ROTULO_STATUS } from './ocorrencia-status';
import type { Ocorrencia, StatusOcorrencia } from './ocorrencia.types';

/** Código curto exibido nas telas (`#` e os 6 últimos caracteres do id), o mesmo da tabela do gestor. */
export const codigoDaOcorrencia = (id: string) => `#${id.slice(-6)}`;

const DIA_E_MES = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const DATA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** "24/11", no fuso do navegador. */
export const diaEMes = (iso: string) => DIA_E_MES.format(new Date(iso));
/** "24/11/2026", no fuso do navegador. */
export const dataCompleta = (iso: string) => DATA.format(new Date(iso));
/** "24/11, 17:30", no fuso do navegador. */
export const dataEHora = (iso: string) => `${diaEMes(iso)}, ${HORA.format(new Date(iso))}`;

/** Item da Timeline do Figma: `{ title, meta, note, pending }`. */
export type ItemDaLinhaDoTempo = {
  titulo: string;
  meta: string;
  nota?: string;
  pendente: boolean;
};

/** Fluxo principal do enunciado. CANCELADA é saída e não tem etapas seguintes. */
const FLUXO: StatusOcorrencia[] = ['ABERTA', 'EM_ANALISE', 'EM_ATENDIMENTO', 'RESOLVIDA'];

/**
 * Quem fez algo, do ponto de vista de quem está vendo. O contrato só traz ids, então os nomes não aparecem: a pessoa
 * da sessão vê "você"; as demais aparecem pelo papel. Só gestores mudam status, e só o dono e gestores comentam.
 */
function quem(id: string, ocorrencia: Pick<Ocorrencia, 'solicitante'>, usuarioId: string | undefined) {
  if (id === usuarioId) return 'por você';
  return id === ocorrencia.solicitante ? 'pelo solicitante' : 'pela gestão';
}

/** Autor de um comentário, com a mesma regra de `quem`. */
export function autorDoComentario(autor: string, ocorrencia: Pick<Ocorrencia, 'solicitante'>, usuarioId: string | undefined) {
  if (autor === usuarioId) return 'Você';
  return autor === ocorrencia.solicitante ? 'Solicitante' : 'Gestão';
}

type Opcoes = {
  /** Id do usuário da sessão, para mostrar "por você". */
  usuarioId?: string;
  /**
   * `true` na lista ("Andamento do #…"): cada etapa pelo nome do novo status, sem observação.
   * `false` no detalhe ("Histórico"): "Anterior → Novo" com a observação registrada.
   */
  resumida?: boolean;
};

/**
 * Itens da Timeline de uma ocorrência: a abertura, cada mudança de status do histórico (na ordem gravada) e as etapas
 * ainda pendentes do fluxo principal, terminando na avaliação do solicitante. Cabe nos 5 itens do Figma.
 */
export function linhaDoTempo(ocorrencia: Ocorrencia, { usuarioId, resumida = false }: Opcoes = {}): ItemDaLinhaDoTempo[] {
  const itens: ItemDaLinhaDoTempo[] = [{
    titulo: ROTULO_STATUS.ABERTA,
    meta: `${dataEHora(ocorrencia.createdAt)} · ${quem(ocorrencia.solicitante, ocorrencia, usuarioId)}`,
    ...(!resumida && { nota: 'Registro inicial' }),
    pendente: false,
  }];

  for (const transicao of ocorrencia.historico) {
    itens.push({
      titulo: resumida
        ? ROTULO_STATUS[transicao.novoStatus]
        : `${ROTULO_STATUS[transicao.statusAnterior]} → ${ROTULO_STATUS[transicao.novoStatus]}`,
      meta: `${dataEHora(transicao.dataHora)} · ${quem(transicao.usuarioResponsavel, ocorrencia, usuarioId)}`,
      ...(!resumida && transicao.observacao && { nota: transicao.observacao }),
      pendente: false,
    });
  }

  if (ocorrencia.status === 'CANCELADA') return itens;

  const restantes = FLUXO.slice(FLUXO.indexOf(ocorrencia.status) + 1);
  restantes.forEach((status, indice) => {
    itens.push({ titulo: ROTULO_STATUS[status], meta: indice === 0 ? 'Próxima etapa' : 'Etapa seguinte', pendente: true });
  });

  const tituloDaAvaliacao = ocorrencia.solicitante === usuarioId ? 'Sua avaliação' : 'Avaliação do solicitante';
  if (ocorrencia.avaliacao) {
    itens.push({
      titulo: tituloDaAvaliacao,
      meta: `Nota ${ocorrencia.avaliacao.nota} de 5`,
      ...(!resumida && ocorrencia.avaliacao.comentario && { nota: ocorrencia.avaliacao.comentario }),
      pendente: false,
    });
  } else {
    itens.push({
      titulo: tituloDaAvaliacao,
      meta: ocorrencia.status === 'RESOLVIDA' ? 'Aguardando avaliação' : 'Depois da resolução',
      pendente: true,
    });
  }
  return itens;
}
