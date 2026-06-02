import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ConfiguracoesMain } from './pages/admin/ConfiguracoesMain';
import MainLayout from './layout/MainLayout';
import { Despesas } from './pages/Despesas';
import { Receitas } from './pages/Receitas';
import { Cartoes } from './pages/Cartoes';
import { Investimentos } from './pages/Investimentos';
import { Assinaturas } from './pages/Assinaturas';
import { Relatorios } from './pages/Relatorios';
import { ErrorBoundary, RouteErrorFallback } from './components/ErrorBoundary';

const PrivateRoute = ({ children }: { children: React.ReactNode }) => {
  const { currentUser } = useAuth();
  return currentUser ? <>{children}</> : <Navigate to="/login" replace />;
};

const RouteScreenBoundary = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => {
  const location = useLocation();

  return (
    <ErrorBoundary
      resetKeys={[location.pathname]}
      fallbackRender={({ resetErrorBoundary }) => (
        <RouteErrorFallback
          title={title}
          message="Esta área encontrou um problema inesperado, mas o restante do aplicativo segue protegido."
          onRetry={resetErrorBoundary}
        />
      )}
    >
      {children}
    </ErrorBoundary>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" toastOptions={{ duration: 4000, style: { borderRadius: '16px', background: '#333', color: '#fff' } }} />
        <Routes>
          <Route path="/login" element={<RouteScreenBoundary title="Erro na tela de login"><Login /></RouteScreenBoundary>} />
          
          <Route element={<RouteScreenBoundary title="Erro na navegação principal"><PrivateRoute><MainLayout /></PrivateRoute></RouteScreenBoundary>}>
            <Route path="/dashboard" element={<RouteScreenBoundary title="Erro no dashboard"><Dashboard /></RouteScreenBoundary>} />
            <Route path="/admin" element={<Navigate to="/configuracoes" replace />} />
            <Route path="/configuracoes" element={<RouteScreenBoundary title="Erro nas configurações"><ConfiguracoesMain /></RouteScreenBoundary>} />
            <Route path="/despesas" element={<RouteScreenBoundary title="Erro na tela de despesas"><Despesas /></RouteScreenBoundary>} />
            <Route path="/receitas" element={<RouteScreenBoundary title="Erro na tela de receitas"><Receitas /></RouteScreenBoundary>} />
            <Route path="/cartoes" element={<RouteScreenBoundary title="Erro na tela de cartões"><Cartoes /></RouteScreenBoundary>} />
            <Route path="/assinaturas" element={<RouteScreenBoundary title="Erro na tela de assinaturas"><Assinaturas /></RouteScreenBoundary>} />
            <Route path="/investimentos" element={<RouteScreenBoundary title="Erro na tela de investimentos"><Investimentos /></RouteScreenBoundary>} />
            <Route path="/relatorios" element={<RouteScreenBoundary title="Erro na tela de relatórios"><Relatorios /></RouteScreenBoundary>} />
          </Route>
          
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
