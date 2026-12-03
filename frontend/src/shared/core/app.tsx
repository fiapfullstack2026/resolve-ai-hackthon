import { Route, Routes } from 'react-router-dom';
import { GestorHome } from '../../features/gestor/gestor-home';
import { CadastroPage } from '../../features/identidade/cadastro-page';
import { LoginPage } from '../../features/identidade/login-page';
import { SolicitanteHome } from '../../features/solicitante/solicitante-home';

export function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <main className="mx-auto max-w-3xl p-8">
            <h1 className="text-3xl font-semibold">Resolve Aí</h1>
            <p className="mt-2 text-slate-600">Plataforma de gestão de ocorrências</p>
          </main>
        }
      />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/cadastro" element={<CadastroPage />} />
      <Route path="/solicitante" element={<SolicitanteHome />} />
      <Route path="/gestor" element={<GestorHome />} />
    </Routes>
  );
}
