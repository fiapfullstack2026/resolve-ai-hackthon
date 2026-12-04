import { Link } from 'react-router-dom';

type AppNavProps = {
  /** Usuário autenticado: mostra "Nome · Perfil" e a ação Sair. Sem ele, é a variante pública. */
  usuario?: { nome: string; perfil: 'SOLICITANTE' | 'GESTOR' };
  /** Nome do condomínio, ou "N condomínios" para o gestor com mais de um. */
  condominio?: string;
  onSair?: () => void;
};

const ROTULO_PERFIL = { SOLICITANTE: 'Solicitante', GESTOR: 'Gestor' } as const;

/**
 * AppNav do Figma. Variante pública (user=publico) ou autenticada (user=solicitante|gestor).
 * O botão Sair não existe no Figma e vai para revisão no PR. Os itens de navegação por perfil entram com as telas de cada área.
 */
export function AppNav({ usuario, condominio, onSair }: AppNavProps) {
  return (
    <header className="flex h-[70px] w-full items-center gap-2 rounded-[40px] bg-ink pl-7 pr-3.5">
      <Link to="/" className="min-w-0 flex-1 truncate text-[21px] font-extrabold leading-normal text-white">
        Resolve <span className="text-brand-accent">Aí</span>
        {usuario && condominio && <span className="font-medium"> · {condominio}</span>}
      </Link>
      {usuario && (
        <>
          <p className="px-3.5 text-sm leading-normal text-nav-muted">
            {usuario.nome} · {ROTULO_PERFIL[usuario.perfil]}
          </p>
          <button
            type="button"
            onClick={onSair}
            className="rounded-card px-5 py-3 text-base font-bold leading-normal text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Sair
          </button>
        </>
      )}
    </header>
  );
}
