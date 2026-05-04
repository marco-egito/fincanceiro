import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';

const MainLayout = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [userData, setUserData] = useState<{ nome?: string; photoURL?: string } | null>(null);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    return onSnapshot(doc(db, 'users', currentUser.uid), (docObj) => {
      if (docObj.exists()) {
        setUserData(docObj.data() as { nome?: string; photoURL?: string });
      } else {
        setUserData(null);
      }
    });
  }, [currentUser]);

  useEffect(() => {
    if (isSidebarOpen) {
      document.body.classList.add('sidebar-open');
    } else {
      document.body.classList.remove('sidebar-open');
    }
  }, [isSidebarOpen]);

  const getFirstAndLastName = (fullName: string | null | undefined) => {
    if (!fullName) return 'Usuário';
    const parts = fullName.trim().split(' ');
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[parts.length - 1]}`;
  };

  const isActive = (path: string) => location.pathname.includes(path);

  const pageInfo = (() => {
    if (isActive('/dashboard')) return { title: 'Dashboard', subtitle: 'Visão geral da sua rotina de estudos' };
    if (isActive('/agenda')) return { title: 'Agenda', subtitle: 'Registro de sessões, revisões e exercícios' };
    if (isActive('/cronograma')) return { title: 'Cronograma', subtitle: 'Cursos, matérias e trilhas em andamento' };
    if (isActive('/leitura')) return { title: 'Leitura', subtitle: 'Progresso de livros, metas e prazos' };
    if (isActive('/configuracoes')) return { title: 'Configurações', subtitle: 'Parâmetros do módulo e preferências de cálculo' };
    return { title: 'Estudos Pro', subtitle: 'Plataforma integrada para organizar sua aprendizagem' };
  })();

  const navRoute = (path: string) => {
    setSidebarOpen(false);
    navigate(path);
  };

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/login');
  };

  return (
    <div id="app-container">
      <div className="px-4 lg:px-6 pt-1 z-20 relative mb-6">
        <header
          id="global-glass-header"
          className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 p-4 sm:p-5 rounded-b-[24px] xl:rounded-b-[32px] rounded-t-none shadow-md border-b border-x border-white/10 transition-all"
          style={{ backgroundColor: '#3F4D46' }}
        >
          <div className="flex flex-col justify-center min-w-0 ml-2">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black !text-white tracking-tight truncate">
              {pageInfo.title}
            </h1>
            <p className="text-[10px] sm:text-[11px] font-bold text-white/70 uppercase tracking-wide mt-0.5 truncate">
              {pageInfo.subtitle}
            </p>
          </div>

          <div
            id="header-filters-portal"
            className="flex-1 w-full max-w-2xl xl:mx-4 empty:hidden flex justify-center xl:justify-end"
          ></div>

          <div
            id="user-profile-btn"
            className="header-user-profile flex items-center gap-3 bg-white/10 pl-4 pr-1.5 py-1.5 rounded-xl sm:rounded-2xl border border-white/10 shadow-sm shrink-0"
          >
            <div className="flex flex-col text-right">
              <span className="text-xs font-black text-white whitespace-nowrap">
                {getFirstAndLastName(userData?.nome || currentUser?.displayName)}
              </span>
              <span className="text-[9px] font-bold text-white/60">Minha conta</span>
            </div>
            <div className="user-avatar w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white text-[#3F4D46] flex items-center justify-center font-black text-sm overflow-hidden ring-2 ring-white/20 shadow-sm shrink-0">
              {(userData?.photoURL || currentUser?.photoURL) ? (
                <img
                  src={userData?.photoURL || currentUser?.photoURL}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>
                  {(userData?.nome || currentUser?.displayName)
                    ? (userData?.nome || currentUser?.displayName).substring(0, 2).toUpperCase()
                    : '--'}
                </span>
              )}
            </div>
          </div>
        </header>
      </div>

      <div
        id="sidebarOverlay"
        className={`sidebar-overlay ${isSidebarOpen ? 'visible' : ''}`}
        onClick={() => setSidebarOpen(false)}
      ></div>

      <aside id="sidebar" className="sidebar">
        <nav className="grid grid-cols-3 gap-2 w-full">
          <button
            onClick={() => navRoute('/dashboard')}
            id="nav-dashboard"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/dashboard') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-chart-column text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Dashboard</span>
          </button>

          <button
            onClick={() => navRoute('/agenda')}
            id="nav-agenda"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/agenda') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-calendar-check text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Agenda</span>
          </button>

          <button
            onClick={() => navRoute('/cronograma')}
            id="nav-cronograma"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/cronograma') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-route text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Cronograma</span>
          </button>

          <button
            onClick={() => navRoute('/leitura')}
            id="nav-leitura"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/leitura') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-book-open-reader text-lg mb-1"></i>
            <span className="text-[9px] font-bold">Leitura</span>
          </button>

          <button
            onClick={() => navRoute('/configuracoes')}
            id="nav-configuracoes"
            className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/configuracoes') ? 'active' : ''}`}
          >
            <i className="fa-solid fa-sliders text-lg mb-1"></i>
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

      <button
        id="mobileMenuBtn"
        className="mobile-menu-trigger text-white"
        onClick={() => setSidebarOpen((value) => !value)}
      >
        <i className="fa-solid fa-bars-staggered"></i>
      </button>

      <main className="main-content">
        <div id="app-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default MainLayout;
