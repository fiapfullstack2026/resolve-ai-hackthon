import { Link } from 'react-router-dom';

/** Variante pública do AppNav (user=publico). Os itens de navegação por perfil entram com as telas autenticadas. */
export function AppNav() {
  return (
    <header className="flex h-[70px] w-full items-center rounded-[40px] bg-ink pl-7 pr-3.5">
      <Link to="/" className="text-[21px] font-extrabold leading-normal text-white">
        Resolve <span className="text-brand-accent">Aí</span>
      </Link>
    </header>
  );
}
