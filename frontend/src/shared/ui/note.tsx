import type { HTMLAttributes } from 'react';

export function Note({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`w-full rounded-2xl bg-note px-4 py-3.5 text-[15px] leading-normal text-note-fg ${className}`}
      {...props}
    />
  );
}
