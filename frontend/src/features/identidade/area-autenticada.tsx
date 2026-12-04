import type { ReactNode } from 'react';
import { AppNav } from '../../shared/ui/app-nav';
import { rotuloDoCondominio } from './condominio';
import { useSessao } from './sessao-context';

/** Moldura das áreas autenticadas: AppNav com o usuário da sessão e a saída. */
export function AreaAutenticada({ children }: { children: ReactNode }) {
  const { sessao, sair } = useSessao();
  return (
    <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col px-4 pb-10 pt-8 sm:px-11">
      <AppNav
        usuario={sessao?.usuario}
        condominio={sessao ? rotuloDoCondominio(sessao.usuario) : undefined}
        onSair={sair}
      />
      <main className="flex-1 pt-8">{children}</main>
    </div>
  );
}
