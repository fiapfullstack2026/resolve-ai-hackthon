import type { ReactNode } from 'react';
import { OcorrenciaPrioridade } from './ocorrencia-prioridade';
import { OcorrenciaStatus } from './ocorrencia-status';
import { codigoDaOcorrencia } from './ocorrencia.formato';
import type { OcorrenciaResumo } from './ocorrencia.types';

type OcorrenciaHeroProps = {
  ocorrencia: OcorrenciaResumo;
  /** Linhas de contexto abaixo do título (categoria, local, datas). */
  info: ReactNode;
  /** Mostra a descrição completa (detalhe). */
  comDescricao?: boolean;
  /** Ação no rodapé, como "Ver detalhes" na lista. */
  acao?: ReactNode;
};

/** OccurrenceHero do Figma: código, status, prioridade, título e contexto sobre o fundo da marca. */
export function OcorrenciaHero({ ocorrencia, info, comDescricao = false, acao }: OcorrenciaHeroProps) {
  return (
    <article
      aria-labelledby={`ocorrencia-${ocorrencia.id}`}
      className="flex flex-col rounded-card bg-brand px-[34px] py-[30px] text-white"
    >
      <div className="flex flex-wrap items-center gap-[10px]">
        <span className="text-sm font-extrabold leading-normal">{codigoDaOcorrencia(ocorrencia.id)}</span>
        <OcorrenciaStatus status={ocorrencia.status} tamanho="padrao" />
        <OcorrenciaPrioridade prioridade={ocorrencia.prioridade} estilo="pilula" />
      </div>
      <h2 id={`ocorrencia-${ocorrencia.id}`} className="pt-4 text-[27px] font-extrabold leading-[1.4] [overflow-wrap:anywhere]">
        {ocorrencia.titulo}
      </h2>
      <div className="pt-1.5 text-base leading-normal">{info}</div>
      {comDescricao && (
        <p className="whitespace-pre-line pt-2.5 text-base leading-normal [overflow-wrap:anywhere]">{ocorrencia.descricao}</p>
      )}
      {acao && <div className="pt-[18px]">{acao}</div>}
    </article>
  );
}
