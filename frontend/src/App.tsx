import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { CadastroPage } from './pages/auth/CadastroPage';
import { RecuperarSenhaPage } from './pages/auth/RecuperarSenhaPage';
import { RelatoriosPage } from './pages/RelatoriosPage';
import { TransacoesPage } from './pages/TransacoesPage';
import { AgendamentosPage } from './pages/AgendamentosPage';
import { CategoriasPage } from './pages/CategoriasPage';
import { PerfilPage } from './pages/PerfilPage';

const RotaProtegida: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, carregando } = useAuth();

  if (carregando) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#f28507]" />
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const RotaPublica: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, carregando } = useAuth();

  if (carregando) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#f28507]" />
      </div>
    );
  }

  if (token) {
    return <Navigate to="/relatorios" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <RotaPublica>
                  <LoginPage />
                </RotaPublica>
              }
            />
            <Route
              path="/cadastro"
              element={
                <RotaPublica>
                  <CadastroPage />
                </RotaPublica>
              }
            />
            <Route
              path="/recuperar-senha"
              element={
                <RotaPublica>
                  <RecuperarSenhaPage />
                </RotaPublica>
              }
            />

            <Route
              path="/"
              element={
                <RotaProtegida>
                  <AppLayout />
                </RotaProtegida>
              }
            >
              <Route index element={<Navigate to="/relatorios" replace />} />
              <Route path="relatorios" element={<RelatoriosPage />} />
              <Route path="transacoes" element={<TransacoesPage />} />
              <Route path="agendamentos" element={<AgendamentosPage />} />
              <Route path="categorias" element={<CategoriasPage />} />
              <Route path="perfil" element={<PerfilPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
};
