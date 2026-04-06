import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Configuracoes } from './pages/Configuracoes';
import MainLayout from './layout/MainLayout';
import { Despesas } from './pages/Despesas';
import { Receitas } from './pages/Receitas';
import { Cartoes } from './pages/Cartoes';
import { Investimentos } from './pages/Investimentos';

const PrivateRoute = ({ children }: { children: React.ReactNode }) => {
  const { currentUser } = useAuth();
  return currentUser ? <>{children}</> : <Navigate to="/login" replace />;
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" toastOptions={{ duration: 4000, style: { borderRadius: '16px', background: '#333', color: '#fff' } }} />
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route element={<PrivateRoute><MainLayout /></PrivateRoute>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/admin" element={<Configuracoes />} />
            <Route path="/admin/categorias" element={<Navigate to="/admin" replace />} />
            <Route path="/despesas" element={<Despesas />} />
            <Route path="/receitas" element={<Receitas />} />
            <Route path="/cartoes" element={<Cartoes />} />
            <Route path="/investimentos" element={<Investimentos />} />
          </Route>
          
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
