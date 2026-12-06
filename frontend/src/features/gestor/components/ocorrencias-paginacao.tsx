import { Button } from "../../../shared/ui/button";

type OcorrenciasPaginacaoProps = {
  page: number;
  limit: number;
  total: number;
  onChange: (page: number) => void;
};

export function OcorrenciasPaginacao({
  page,
  limit,
  total,
  onChange,
}: OcorrenciasPaginacaoProps) {
  const totalPaginas = Math.max(1, Math.ceil(total / limit));

  const inicio = total === 0 ? 0 : (page - 1) * limit + 1;
  const fim = Math.min(page * limit, total);

  return (
    <div className="flex flex-col items-center justify-between gap-2 px-1 sm:flex-row">
      <p className="text-xs font-medium text-muted" aria-live="polite">
        Mostrando {inicio}–{fim} de {total}
      </p>

      <nav
        aria-label="Paginação das ocorrências"
        className="flex flex-wrap items-center justify-center gap-1"
      >
        <Button
          variant="outline"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="!h-8 !border-line !px-2.5 !text-xs !font-medium !text-ink"
        >
          Anterior
        </Button>

        {Array.from({ length: totalPaginas }, (_, index) => {
          const numero = index + 1;
          const ativa = numero === page;

          return (
            <Button
              key={numero}
              variant={ativa ? "primary" : "outline"}
              aria-label={`Página ${numero}`}
              aria-current={ativa ? "page" : undefined}
              onClick={() => {
                if (!ativa) onChange(numero);
              }}
              className={`!h-8 !min-w-8 !px-1.5 !text-xs !font-semibold ${
                ativa ? "" : "!border-line !text-ink"
              }`}
            >
              {numero}
            </Button>
          );
        })}

        <Button
          variant="outline"
          disabled={page >= totalPaginas}
          onClick={() => onChange(page + 1)}
          className="!h-8 !border-line !px-2.5 !text-xs !font-medium !text-ink"
        >
          Próxima
        </Button>
      </nav>
    </div>
  );
}
