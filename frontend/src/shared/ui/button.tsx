import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'outline' | 'inverse' | 'link';

const base = 'inline-flex items-center justify-center rounded-card text-base font-bold leading-normal '
  + 'transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand '
  + 'disabled:cursor-not-allowed disabled:opacity-60';

const variants: Record<ButtonVariant, string> = {
  primary: 'h-[50px] border-2 border-brand bg-brand px-6 text-white hover:opacity-90',
  outline: 'h-[50px] border-2 border-brand bg-white px-6 text-brand hover:bg-note',
  inverse: 'h-[50px] border-2 border-white bg-white px-6 text-brand hover:opacity-90',
  link: 'text-brand underline-offset-4 hover:underline',
};

export function buttonClasses(variant: ButtonVariant = 'primary', className = '') {
  return `${base} ${variants[variant]} ${className}`.trim();
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant };

export function Button({ variant = 'primary', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, className)} {...props} />;
}
