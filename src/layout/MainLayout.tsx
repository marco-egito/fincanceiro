import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auth } from '../services/firebase';

const MainLayout = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (isSidebarOpen) {
      document.body.classList.add('sidebar-open');
    } else {
      document.body.classList.remove('sidebar-open');
    }
  }, [isSidebarOpen]);

  const toggleSidebar = () => {
    setSidebarOpen(!isSidebarOpen);
  };

  const navRoute = (path: string) => {
    setSidebarOpen(false);
    navigate(path);
  };

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/login');
  };

  // Pega a rota atual para o botão active
  const isActive = (path: string) => location.pathname.includes(path);

  return (
    <div id="app-container">
      
      {/* HEADER ORIGINAL */}
      <header id="app-header" className="app-header">
        <div className="flex flex-col justify-center">
          <h1 id="header-title" className="text-sm font-bold text-white leading-tight">
            Financeiro Pro
          </h1>
        </div>

        <div className="header-user-profile flex items-center gap-3">
          <div className="text-right">
            <p className="user-name-display text-[11px] font-bold text-white">
              {currentUser?.displayName || 'Usuário'}
            </p>
          </div>
          <div className="user-avatar w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold text-xs border border-white/30 backdrop-blur-sm">
            <span className="user-initials">
              {currentUser?.displayName ? currentUser.displayName.substring(0, 2).toUpperCase() : '--'}
            </span>
          </div>
        </div>
      </header>

      {/* OVERLAY DO SIDEBAR (MOBILE) */}
      <div 
         id="sidebarOverlay" 
         className={`sidebar-overlay ${isSidebarOpen ? 'visible' : ''}`}
         onClick={() => setSidebarOpen(false)}
      ></div>

      {/* SIDEBAR - GAVETA FLUTUANTE (ORIGINAL) */}
      <aside id="sidebar" className="sidebar">
        <nav className="grid grid-cols-3 gap-2 w-full">
          <button
            onClick={() => navRoute('/dashboard')}
            id="nav-dashboard"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/dashboard') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-house-chimney text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Início</span>
          </button>
          
          <button
            onClick={() => navRoute('/receitas')}
            id="nav-receitas"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/receitas') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-arrow-up-right-dots text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Receitas</span>
          </button>
          
          <button
            onClick={() => navRoute('/despesas')}
            id="nav-despesas"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/despesas') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-file-invoice-dollar text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Despesas</span>
          </button>
          
          <button
            onClick={() => navRoute('/investimentos')}
            id="nav-investimentos"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/investimentos') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-chart-line text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Investir</span>
          </button>
          
          <button
            onClick={() => navRoute('/admin')}
            id="nav-configuracoes"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/admin') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-gear text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Ajustes</span>
          </button>

          <button
            id="logoutBtn"
            onClick={handleLogout}
            className="nav-btn flex flex-col items-center p-3 rounded-2xl text-red-400 hover:text-red-300"
          >
            <i className="fa-solid fa-right-from-bracket text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Sair</span>
          </button>
        </nav>
      </aside>

      {/* MOBILE MENU BUTTON FAB */}
      <button
        id="mobileMenuBtn"
        className="mobile-menu-trigger text-white"
        onClick={toggleSidebar}
      >
        <i className="fa-solid fa-bars-staggered"></i>
      </button>

      {/* MAIN CONTENT DIV */}
      <main className="main-content">
        <div id="app-content">
          <Outlet />
        </div>
      </main>

    </div>
  );
};

export default MainLayout;
