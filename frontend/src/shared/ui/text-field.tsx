import { type InputHTMLAttributes, type Ref, useId } from 'react';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
};

export function TextField({ label, hint, error, id, className = '', ref, ...props }: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint && !error ? `${inputId}-dica` : undefined;
  const errorId = error ? `${inputId}-erro` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex w-full flex-col gap-0.5 ${className}`}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-bold leading-normal text-ink">
          {label}
        </label>
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={'h-12 w-full rounded-field border bg-white px-[19px] text-base leading-normal text-ink '
            + 'placeholder:text-placeholder focus:outline-2 focus:outline-offset-1 '
            + (error ? 'border-brand focus:outline-brand' : 'border-field focus:outline-ink')}
          {...props}
        />
      </div>
      {error && (
        <p id={errorId} className="text-[13px] font-bold leading-normal text-brand">{error}</p>
      )}
      {hintId && (
        <p id={hintId} className="text-[13px] leading-normal text-muted">{hint}</p>
      )}
    </div>
  );
}
