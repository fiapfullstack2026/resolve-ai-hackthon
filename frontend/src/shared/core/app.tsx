import { Route, Routes } from "react-router-dom";
import { GestorHome } from "../../features/gestor/gestor-home";
import { CadastroPage } from "../../features/identidade/cadastro-page";
import { EsqueciSenhaPage } from "../../features/identidade/esqueci-senha-page";
import { RedefinirSenhaPage } from "../../features/identidade/redefinir-senha-page";
import { RotaProtegida } from "../../features/identidade/rota-protegida";
import { LoginPage } from "../../features/identidade/login-page";
import { MinhasOcorrenciasPage } from "../../features/solicitante/pages/minhas-ocorrencias-page";
import { NovaOcorrenciaPage } from "../../features/solicitante/pages/nova-ocorrencia-page";
import { OcorrenciaPage } from "../../features/solicitante/pages/ocorrencia-page";
import { OcorrenciasPage } from "../../features/gestor/pages/ocorrencias-page";
import { OcorrenciaDetalhePage } from "../../features/gestor/pages/ocorrencia-detalhe-page";
import { GestaoOcorrenciaPage } from "../../features/gestor/pages/gestao-ocorrencia-page";

export function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <main className="mx-auto max-w-3xl p-8">
            <h1 className="text-3xl font-semibold">Resolve Aí</h1>
            <p className="mt-2 text-slate-600">
              Plataforma de gestão de ocorrências
            </p>
          </main>
        }
      />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/cadastro" element={<CadastroPage />} />
      <Route path="/esqueci-senha" element={<EsqueciSenhaPage />} />
      <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
      <Route element={<RotaProtegida perfil="SOLICITANTE" />}>
        <Route path="/solicitante" element={<MinhasOcorrenciasPage />} />
        <Route
          path="/solicitante/ocorrencias/nova"
          element={<NovaOcorrenciaPage />}
        />
        <Route
          path="/solicitante/ocorrencias/:id"
          element={<OcorrenciaPage />}
        />
      </Route>
      <Route element={<RotaProtegida perfil="GESTOR" />}>
        <Route path="/gestor" element={<GestorHome />} />

        <Route path="/gestor/ocorrencias" element={<OcorrenciasPage />} />

        <Route
          path="/gestor/ocorrencias/:id"
          element={<OcorrenciaDetalhePage />}
        />

        <Route
          path="/gestor/ocorrencias/:id/gestao"
          element={<GestaoOcorrenciaPage />}
        />
      </Route>
    </Routes>
  );
}
