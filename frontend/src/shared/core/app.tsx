import { Route, Routes } from 'react-router-dom';
import { CadastroPage } from '../../features/identidade/cadastro-page';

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
      <Route path="/cadastro" element={<CadastroPage />} />
    </Routes>
  );
}
