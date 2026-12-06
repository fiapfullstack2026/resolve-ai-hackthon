import { type Ref, type TextareaHTMLAttributes, useId } from 'react';

type TextAreaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLTextAreaElement>;
};

/** TextAreaField do Figma: o TextField para textos longos, com altura de 130 px. */
export function TextAreaField({ label, hint, error, id, className = '', ref, ...props }: TextAreaFieldProps) {
  const generatedId = useId();
  const areaId = id ?? generatedId;
  const hintId = hint && !error ? `${areaId}-dica` : undefined;
  const errorId = error ? `${areaId}-erro` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex w-full flex-col gap-0.5 ${className}`}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={areaId} className="text-sm font-bold leading-normal text-ink">
          {label}
        </label>
        <textarea
          ref={ref}
          id={areaId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={'min-h-[130px] w-full resize-y rounded-[22px] border bg-white px-[19px] py-3 text-base leading-normal text-ink '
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
