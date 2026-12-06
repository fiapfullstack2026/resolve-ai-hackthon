import { Link, NavLink, useLocation } from "react-router-dom";

type AppNavProps = {
  /** Usuário autenticado: mostra "Nome · Perfil" e a ação Sair. Sem ele, é a variante pública. */
  usuario?: { nome: string; perfil: "SOLICITANTE" | "GESTOR" };
  /** Nome do condomínio, ou "N condomínios" para o gestor com mais de um. */
  condominio?: string;
  onSair?: () => void;
};

const ROTULO_PERFIL = {
  SOLICITANTE: "Solicitante",
  GESTOR: "Gestor",
} as const;

const MENU_STYLE =
  "whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold leading-normal text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

const itemDoMenu = (ativo: boolean) =>
  `${MENU_STYLE} ${ativo ? "bg-brand" : "hover:bg-white/10"}`;

const NOVA_OCORRENCIA = "/solicitante/ocorrencias/nova";

/**
 * AppNav do Figma. Variante pública ou autenticada.
 * Os itens de navegação são exibidos conforme o perfil.
 */
export function AppNav({ usuario, condominio, onSair }: AppNavProps) {
  const { pathname } = useLocation();
  const novaAtiva = pathname === NOVA_OCORRENCIA;
  // O detalhe de uma ocorrência continua sob "Minhas ocorrências", como no Figma.
  const minhasAtiva = !novaAtiva && (pathname === "/solicitante" || pathname.startsWith("/solicitante/ocorrencias/"));

  return (
    <header className="flex h-14 w-full items-center gap-2 rounded-[28px] bg-ink pl-5 pr-3">
      <Link
        to="/"
        className="min-w-0 flex-1 truncate text-lg font-extrabold leading-normal text-white"
      >
        Resolve <span className="text-brand-accent">Aí</span>
        {usuario && condominio && (
          <span className="font-medium"> · {condominio}</span>
        )}
      </Link>

      {usuario?.perfil === "GESTOR" && (
        <nav
          aria-label="Navegação do gestor"
          className="flex shrink-0 items-center gap-1"
        >
          <NavLink
            to="/gestor"
            end
            className={({ isActive }) =>
              `${MENU_STYLE} ${isActive ? "bg-brand" : "hover:bg-white/10"}`
            }
          >
            Painel
          </NavLink>

          <NavLink
            to="/gestor/ocorrencias"
            className={({ isActive }) =>
              `${MENU_STYLE} ${isActive ? "bg-brand" : "hover:bg-white/10"}`
            }
          >
            Ocorrências
          </NavLink>
        </nav>
      )}

      {usuario?.perfil === "SOLICITANTE" && (
        <nav
          aria-label="Navegação do solicitante"
          className="flex shrink-0 items-center gap-1"
        >
          <Link
            to="/solicitante"
            aria-current={minhasAtiva ? "page" : undefined}
            className={itemDoMenu(minhasAtiva)}
          >
            Minhas ocorrências
          </Link>

          <Link
            to={NOVA_OCORRENCIA}
            aria-current={novaAtiva ? "page" : undefined}
            className={itemDoMenu(novaAtiva)}
          >
            Nova ocorrência
          </Link>
        </nav>
      )}

      {usuario && (
        <>
          <p className="hidden px-2 text-xs leading-normal text-nav-muted md:block">
            {usuario.nome} · {ROTULO_PERFIL[usuario.perfil]}
          </p>

          <button
            type="button"
            onClick={onSair}
            className={`${MENU_STYLE} shrink-0 hover:bg-white/10`}
          >
            Sair
          </button>
        </>
      )}
    </header>
  );
}
