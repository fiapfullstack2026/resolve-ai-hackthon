import { type Ref, type SelectHTMLAttributes, useId } from 'react';

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  /** Opções na ordem de exibição. */
  options: readonly string[];
  /** Primeira opção, sem valor, exibida enquanto nada foi escolhido. */
  placeholder?: string;
  error?: string;
  ref?: Ref<HTMLSelectElement>;
};

/** SelectField do Figma: mesmo rótulo, borda e mensagem de erro do TextField, com a seta à direita. */
export function SelectField({ label, options, placeholder, error, id, className = '', ref, ...props }: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = error ? `${selectId}-erro` : undefined;

  return (
    <div className={`flex w-full flex-col gap-0.5 ${className}`}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={selectId} className="text-sm font-bold leading-normal text-ink">
          {label}
        </label>
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            className={'h-12 w-full appearance-none rounded-field border bg-white pl-[19px] pr-12 text-base leading-normal text-ink '
              + 'focus:outline-2 focus:outline-offset-1 '
              + (error ? 'border-brand focus:outline-brand' : 'border-field focus:outline-ink')}
            {...props}
          >
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            {options.map((opcao) => (
              <option key={opcao} value={opcao}>{opcao}</option>
            ))}
          </select>
          <svg
            aria-hidden="true"
            viewBox="0 0 10 5"
            className="pointer-events-none absolute right-[22px] top-1/2 h-[5px] w-2.5 -translate-y-1/2 text-ink"
          >
            <path d="M1 0.5 5 4.5 9 0.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      {error && (
        <p id={errorId} className="text-[13px] font-bold leading-normal text-brand">{error}</p>
      )}
    </div>
  );
}
