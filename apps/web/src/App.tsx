import { Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import { AppLayout } from "@/components/AppLayout";
import { LoginPage } from "@/pages/LoginPage";
import { HomePage } from "@/pages/home/HomePage";
import { LancamentosPage } from "@/pages/lancamentos/LancamentosPage";
import { DashboardPage } from "@/pages/dashboard/DashboardPage";
import { OrcamentoPage } from "@/pages/orcamento/OrcamentoPage";
import { ContasPage } from "@/pages/contas/ContasPage";
import { CartoesPage } from "@/pages/cartoes/CartoesPage";
import { CartaoFaturaPage } from "@/pages/cartoes/CartaoFaturaPage";
import { CategoriasPage } from "@/pages/categorias/CategoriasPage";
import { PatrimonioPage } from "@/pages/patrimonio/PatrimonioPage";
import { ImportacaoExtratoPage } from "@/pages/importacao/ImportacaoExtratoPage";
import { ImportacaoFaturaPage } from "@/pages/importacao/ImportacaoFaturaPage";
import { BackupPage } from "@/pages/backup/BackupPage";

const queryClient = new QueryClient();

function PrivateRoute({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
      <ToastProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <AppLayout />
              </PrivateRoute>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="lancamentos" element={<LancamentosPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="orcamento" element={<OrcamentoPage />} />
            <Route path="contas" element={<ContasPage />} />
            <Route path="cartoes" element={<CartoesPage />} />
            <Route path="cartoes/fatura" element={<CartaoFaturaPage />} />
            <Route path="cartoes/fatura/:id" element={<CartaoFaturaPage />} />
            <Route path="categorias" element={<CategoriasPage />} />
            <Route path="patrimonio" element={<PatrimonioPage />} />
            <Route path="importacao/extrato" element={<ImportacaoExtratoPage />} />
            <Route path="importacao/fatura" element={<ImportacaoFaturaPage />} />
            <Route path="backup" element={<BackupPage />} />
          </Route>
        </Routes>
      </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
