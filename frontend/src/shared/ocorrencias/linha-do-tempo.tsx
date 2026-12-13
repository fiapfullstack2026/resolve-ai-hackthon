import type { ItemDaLinhaDoTempo } from './ocorrencia.formato';

/** Timeline do Figma: etapas concluídas com o marcador preenchido e pendentes só com o contorno. */
export function LinhaDoTempo({ itens }: { itens: ItemDaLinhaDoTempo[] }) {
  return (
    <ol className="flex flex-col">
      {itens.map((item, indice) => (
        <li key={`${indice}-${item.titulo}`} className="flex gap-[14px] pb-[18px] last:pb-0">
          <span
            aria-hidden="true"
            className={`mt-[3px] h-[18px] w-[18px] shrink-0 rounded-full border-2 border-brand ${item.pendente ? 'bg-white' : 'bg-brand'}`}
          />
          <span className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
            <span className={`text-base leading-[1.4] text-ink ${item.pendente ? 'font-medium' : 'font-extrabold'}`}>
              {item.titulo}
              {item.pendente && <span className="sr-only"> (pendente)</span>}
            </span>
            <span className="text-sm leading-normal text-muted">{item.meta}</span>
            {item.nota && <span className="text-sm leading-normal text-muted">{item.nota}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Card lateral com a Timeline ("Histórico" no detalhe, "Andamento do #…" na lista). */
export function CartaoLinhaDoTempo({ titulo, itens }: { titulo: string; itens: ItemDaLinhaDoTempo[] }) {
  return (
    <section aria-label={titulo} className="flex flex-col rounded-card border border-line bg-white px-[27px] py-[25px]">
      <h2 className="pb-[14px] text-[19px] font-extrabold leading-normal text-ink">{titulo}</h2>
      <LinhaDoTempo itens={itens} />
    </section>
  );
}
