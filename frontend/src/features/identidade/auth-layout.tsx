import type { ReactNode } from 'react';
import { AppNav } from '../../shared/ui/app-nav';

const ESPACAMENTO = { 15: 'gap-[15px]', 20: 'gap-5' } as const;

/**
 * AuthLayout do Figma: hero da marca à esquerda e o formulário (login ou cadastro) à direita.
 * `espacamento` é o gap entre os itens do cartão: 15 no cadastro e 20 no login, como no Figma.
 */
export function AuthLayout({ children, espacamento = 15 }: { children: ReactNode; espacamento?: keyof typeof ESPACAMENTO }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col px-4 pb-10 pt-8 sm:px-11">
      <AppNav />
      <main className="flex flex-1 gap-[26px] pt-8">
        <section className="hidden flex-1 flex-col justify-center gap-6 rounded-card bg-brand p-16 text-white lg:flex">
          <h2 className="text-[56px] font-extrabold leading-[1.15]">
            Registre, acompanhe e resolva ocorrências em um só lugar.
          </h2>
          <p className="max-w-[600px] text-[21px] leading-normal">Mais organização para condomínios.</p>
        </section>
        <section className={`flex w-full flex-col justify-center ${ESPACAMENTO[espacamento]} rounded-card border border-line bg-white px-6 py-[39px] sm:px-[43px] lg:w-[500px] lg:shrink-0`}>
          {children}
        </section>
      </main>
    </div>
  );
}
