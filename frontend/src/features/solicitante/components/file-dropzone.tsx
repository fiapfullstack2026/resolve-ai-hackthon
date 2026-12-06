import { type DragEvent, type Ref, useEffect, useId, useState } from 'react';

type FileDropzoneProps = {
  label: string;
  /** Tipos aceitos pelo seletor de arquivos, ex.: `image/jpeg,image/png`. */
  accept: string;
  hint?: string;
  error?: string;
  value: File | null;
  onChange: (arquivo: File | null) => void;
  onBlur?: () => void;
  name?: string;
  ref?: Ref<HTMLInputElement>;
};

const formatarTamanho = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;

/** Miniatura local do arquivo escolhido, sem enviá-lo. */
function usePrevia(arquivo: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!arquivo || !arquivo.type.startsWith('image/') || typeof URL.createObjectURL !== 'function') {
      setUrl(null);
      return;
    }
    const criada = URL.createObjectURL(arquivo);
    setUrl(criada);
    return () => URL.revokeObjectURL(criada);
  }, [arquivo]);
  return url;
}

/**
 * FileDropzone do Figma: arrastar e soltar ou escolher um arquivo. O `input` fica visualmente oculto, mas recebe o
 * foco pelo teclado (Tab) e abre o seletor com Enter ou Espaço; a área inteira é o rótulo dele.
 */
export function FileDropzone({ label, accept, hint, error, value, onChange, onBlur, name, ref }: FileDropzoneProps) {
  const inputId = useId();
  const hintId = hint && !error ? `${inputId}-dica` : undefined;
  const errorId = error ? `${inputId}-erro` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  const [arrastando, setArrastando] = useState(false);
  const previa = usePrevia(value);

  function soltar(evento: DragEvent<HTMLLabelElement>) {
    evento.preventDefault();
    setArrastando(false);
    const arquivo = evento.dataTransfer.files[0];
    if (arquivo) onChange(arquivo);
  }

  const borda = error ? 'border-brand' : arrastando ? 'border-brand bg-note' : 'border-field bg-white';

  return (
    <div className="flex w-full flex-col gap-0.5">
      <div className="flex flex-col gap-1.5">
        <span id={`${inputId}-rotulo`} className="text-sm font-bold leading-normal text-ink">{label}</span>
        <label
          htmlFor={inputId}
          onDragOver={(evento) => {
            evento.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={soltar}
          className={`flex min-h-[130px] cursor-pointer items-center justify-center gap-4 rounded-[22px] border border-dashed px-5 py-4 text-center text-base leading-normal text-ink transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ink ${borda}`}
        >
          <input
            ref={ref}
            id={inputId}
            name={name}
            type="file"
            accept={accept}
            aria-labelledby={`${inputId}-rotulo ${inputId}-acao`}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="sr-only"
            onBlur={onBlur}
            onChange={(evento) => {
              onChange(evento.target.files?.[0] ?? null);
              // Permite escolher de novo o mesmo arquivo depois de removê-lo.
              evento.target.value = '';
            }}
          />
          {value ? (
            <>
              {previa && <img src={previa} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />}
              <span className="flex min-w-0 flex-col items-start text-left">
                <span className="max-w-full truncate font-bold">{value.name}</span>
                <span className="text-sm text-muted">{formatarTamanho(value.size)}</span>
                <span id={`${inputId}-acao`} className="text-sm font-bold text-brand">Trocar imagem</span>
              </span>
            </>
          ) : (
            <span>
              Arraste uma imagem ou{' '}
              <span id={`${inputId}-acao`} className="font-bold text-brand">escolha um arquivo</span>
            </span>
          )}
        </label>
      </div>
      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="self-start text-[13px] font-bold leading-normal text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
        >
          Remover imagem
        </button>
      )}
      {error && (
        <p id={errorId} className="text-[13px] font-bold leading-normal text-brand">{error}</p>
      )}
      {hintId && (
        <p id={hintId} className="text-[13px] leading-normal text-muted">{hint}</p>
      )}
    </div>
  );
}
