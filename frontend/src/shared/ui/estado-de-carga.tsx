import type { ReactNode } from 'react';
import { Button } from './button';

const CAIXA = 'flex min-h-32 flex-col items-center justify-center gap-2 rounded-card border border-line bg-white p-7 text-center';

/** Carregamento de uma consulta, anunciado ao leitor de tela. */
export function Carregando({ mensagem }: { mensagem: string }) {
  return (
    <div role="status" className={CAIXA}>
      <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand" />
      <p className="text-sm text-muted">{mensagem}</p>
    </div>
  );
}

/** Falha de uma consulta, com a ação de tentar de novo. */
export function FalhaAoCarregar({ mensagem, onTentarNovamente }: { mensagem: string; onTentarNovamente: () => void }) {
  return (
    <div role="alert" className={CAIXA}>
      <p className="text-sm font-bold text-brand">{mensagem}</p>
      <Button variant="outline" className="!h-10 !px-4 !text-sm" onClick={onTentarNovamente}>Tentar novamente</Button>
    </div>
  );
}

/** Resultado vazio ou recurso ausente: título, explicação e uma ação opcional. */
export function Vazio({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <div className={CAIXA}>
      <h2 className="text-[19px] font-extrabold leading-normal text-ink">{titulo}</h2>
      <p className="text-[15px] text-muted">{children}</p>
      {acao && <div className="pt-2">{acao}</div>}
    </div>
  );
}
