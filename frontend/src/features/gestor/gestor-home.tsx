import { lerSessao } from '../identidade/sessao';

/** Destino provisório do GESTOR após o login. A área real vem com as issues #9 a #12 e #17. */
export function GestorHome() {
  const nome = lerSessao()?.usuario.nome;
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-extrabold">Área do gestor</h1>
      {nome && <p className="mt-2 text-muted">Olá, {nome}.</p>}
    </main>
  );
}
