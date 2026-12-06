import { Note } from '../../../shared/ui/note';

const ETAPAS = [
  { titulo: 'Aberta', descricao: 'Seu registro entra na fila' },
  { titulo: 'Em análise', descricao: 'O gestor avalia e define a prioridade' },
  { titulo: 'Em atendimento', descricao: 'Um responsável cuida do problema' },
  { titulo: 'Resolvida', descricao: 'A solução fica registrada' },
];

/** NextSteps do Figma: as etapas do fluxo principal, mostradas ao lado do formulário. */
export function ProximosPassos() {
  return (
    <aside aria-labelledby="proximos-passos" className="flex flex-col gap-4 rounded-card border border-line bg-white p-7">
      <h2 id="proximos-passos" className="text-[19px] font-extrabold leading-normal text-ink">O que acontece depois</h2>
      <ol className="flex flex-col gap-4">
        {ETAPAS.map((etapa) => (
          <li key={etapa.titulo} className="flex gap-3">
            <span aria-hidden="true" className="mt-1 h-[18px] w-[18px] shrink-0 rounded-full border-2 border-brand" />
            <span className="flex flex-col">
              <span className="text-base leading-normal text-ink">{etapa.titulo}</span>
              <span className="text-sm leading-normal text-muted">{etapa.descricao}</span>
            </span>
          </li>
        ))}
      </ol>
      <Note>Uma boa foto ajuda a equipe a entender o problema mais rápido.</Note>
    </aside>
  );
}
