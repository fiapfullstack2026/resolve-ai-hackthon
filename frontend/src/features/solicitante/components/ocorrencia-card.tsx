import { Link } from 'react-router-dom';
import { buttonClasses } from '../../../shared/ui/button';
import { OcorrenciaStatus } from '../../../shared/ocorrencias/ocorrencia-status';
import { codigoDaOcorrencia, diaEMes } from '../../../shared/ocorrencias/ocorrencia.formato';
import type { OcorrenciaResumo } from '../../../shared/ocorrencias/ocorrencia.types';

/** Linha de contexto dos cards e do destaque: "Categoria · Local · Aberta em 24/11". */
export const resumoDaOcorrencia = (ocorrencia: OcorrenciaResumo) =>
  `${ocorrencia.categoria} · ${ocorrencia.localizacao} · Aberta em ${diaEMes(ocorrencia.createdAt)}`;

export const caminhoDoDetalhe = (id: string) => `/solicitante/ocorrencias/${id}`;

/** OccurrenceCard do Figma: código, status, título, contexto e o link para o detalhe. */
export function OcorrenciaCard({ ocorrencia }: { ocorrencia: OcorrenciaResumo }) {
  const tituloId = `card-${ocorrencia.id}`;
  return (
    <article
      aria-labelledby={tituloId}
      className="flex flex-col gap-[18px] rounded-card border border-line bg-white px-[27px] py-[25px] sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-[10px]">
          <span className="text-sm font-extrabold leading-normal text-ink">{codigoDaOcorrencia(ocorrencia.id)}</span>
          <OcorrenciaStatus status={ocorrencia.status} tamanho="padrao" />
        </div>
        <h3 id={tituloId} className="pb-1 pt-3 text-[19px] font-extrabold leading-normal text-ink [overflow-wrap:anywhere]">
          {ocorrencia.titulo}
        </h3>
        <p className="text-[15px] leading-normal text-muted [overflow-wrap:anywhere]">{resumoDaOcorrencia(ocorrencia)}</p>
      </div>
      <Link
        to={caminhoDoDetalhe(ocorrencia.id)}
        aria-describedby={tituloId}
        className={buttonClasses('link', 'shrink-0 self-start sm:self-center')}
      >
        Ver detalhes
      </Link>
    </article>
  );
}
