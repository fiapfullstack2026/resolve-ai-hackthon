import { autorDoComentario, dataEHora } from './ocorrencia.formato';
import type { Ocorrencia } from './ocorrencia.types';

/**
 * CommentThread do Figma, só leitura. O campo "Escreva um comentário" chega com o envio de comentários
 * (`POST /ocorrencias/{id}/comentarios`), em outra issue.
 */
export function Comentarios({ ocorrencia, usuarioId }: { ocorrencia: Ocorrencia; usuarioId?: string }) {
  return (
    <section aria-labelledby="comentarios" className="flex flex-col rounded-card border border-line bg-white px-[27px] py-[25px]">
      <h2 id="comentarios" className="pb-[14px] text-[19px] font-extrabold leading-normal text-ink">Comentários</h2>
      {ocorrencia.comentarios.length === 0 ? (
        <p className="text-base leading-normal text-muted">Nenhum comentário ainda.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {ocorrencia.comentarios.map((comentario) => (
            <li key={comentario.id} className="flex flex-col leading-normal [overflow-wrap:anywhere]">
              <p className="flex flex-wrap items-baseline gap-[5px]">
                <span className="text-base font-bold text-ink">{autorDoComentario(comentario.autor, ocorrencia, usuarioId)}</span>
                <time dateTime={comentario.dataHora} className="text-[13px] text-muted">{dataEHora(comentario.dataHora)}</time>
              </p>
              <p className="whitespace-pre-line text-base text-ink">{comentario.texto}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
