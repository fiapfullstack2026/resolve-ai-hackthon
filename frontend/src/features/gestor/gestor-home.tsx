import { AreaAutenticada } from '../identidade/area-autenticada';

/** Destino provisório do GESTOR após o login. A área real vem com as issues #9 a #12 e #17. */
export function GestorHome() {
  return (
    <AreaAutenticada>
      <h1 className="text-3xl font-extrabold">Área do gestor</h1>
    </AreaAutenticada>
  );
}
