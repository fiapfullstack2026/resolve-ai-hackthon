import { lerSessao } from '../identidade/sessao';

/** Destino provisório do SOLICITANTE após o login. A área real vem com as issues #7 e #8. */
export function SolicitanteHome() {
  const nome = lerSessao()?.usuario.nome;
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-extrabold">Área do solicitante</h1>
      {nome && <p className="mt-2 text-muted">Olá, {nome}.</p>}
    </main>
  );
}
