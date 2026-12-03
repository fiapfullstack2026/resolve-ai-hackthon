import { AreaAutenticada } from '../identidade/area-autenticada';

/** Destino provisório do SOLICITANTE após o login. A área real vem com as issues #7 e #8. */
export function SolicitanteHome() {
  return (
    <AreaAutenticada>
      <h1 className="text-3xl font-extrabold">Área do solicitante</h1>
    </AreaAutenticada>
  );
}
