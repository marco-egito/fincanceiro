import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auth, db } from '../services/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { QuickAddModal } from '../components/QuickAddModal';
import { ConfigRepository } from '../services/db/ConfigRepository';
import { Joyride, STATUS, EVENTS, ACTIONS } from 'react-joyride';
import type { Step, EventData } from 'react-joyride';

interface MainLayoutUserData {
  nome?: string;
  photoURL?: string;
}

const TOUR_STEPS: Step[] = [
  { target: '#tour-assistente', content: 'Assistente de Finanças tira insights preciosos! Ele analisa seus lançamentos e avisa: "Atenção: Você já comprometeu 100% da sua renda este período. Segure os gastos!"', skipBeacon: true, placement: 'bottom' },
  { target: '#tour-cards', content: 'Toda página de Início traz esses Cards. Eles resumem quanto você ganhou, gastou, se tem saldo livre e quais faturas estão pendentes no mês filtrado.', skipBeacon: true, placement: 'bottom' },
  { target: '#tour-chart-fluxo', content: 'Este é o Fluxo de Caixa Temporal. Ele compara mês a mês (ou dia a dia) a curva do que você ganhou, o que gastou e qual foi seu saldo.', skipBeacon: true, placement: 'bottom' },
  { target: '#tour-chart-burnrate', content: 'A Eficiência Financeira mostra se o seu "custo de vida" está consumindo muito do que você ganha. Tente manter abaixo de 80%!', skipBeacon: true, placement: 'left' },
  { target: '#tour-chart-composicao', content: 'Para saber para onde seu dinheiro foge, esta Composição de Gastos divide suas despesas do mês pelas categorias (Educação, Lazer, etc).', skipBeacon: true, placement: 'top' },
  { target: '#tour-chart-uso-limite', content: 'Fique de olho aqui! Mostra a aproximação de limite que você já queimou nos seus cartões cadastrados.', skipBeacon: true, placement: 'left' },
  { target: '#tour-chart-familiar', content: 'Se você cadastrar familiares para compartilhar a conta, este gráfico informará quem gastou a maior fatia no mês selecionado.', skipBeacon: true, placement: 'top' },
  { target: '#tour-chart-analise', content: 'Esta super visão apresenta cada detalhe do dinheiro já comprometido nos cartões pendentes de pagamento.', skipBeacon: true, placement: 'top' },
  { target: '#quick-add-btn', content: 'Acesso Rápido! Cadastre entradas, saídas ou faça aportes de qualquer lugar apenas clicando neste botão central.', skipBeacon: true, placement: 'top' },
  { target: '#sidebar', content: 'Aqui na guia Lateral você navega entre as páginas fundamentais: Receitas, Despesas, Investimentos e Ajustes.', skipBeacon: true, placement: 'right' },
  { target: '#tour-receitas-barra', content: 'Por exemplo, veja a aba de Receitas! Nesta barra de busca, você acha rapidamente qualquer ganho antigo por nome.', skipBeacon: true, placement: 'bottom' },
  { target: '#tour-receitas-nova', content: 'Aqui existe um botão focado exclusivamente em lançar uma Nova Receita rapidamente.', skipBeacon: true, placement: 'left' },
  { target: '#tour-receitas-tabela', content: 'Todo o histórico detalhado da sua renda e salários previstos ou já recebidos preencherá essa tabela central.', skipBeacon: true, placement: 'top' },
  { target: '#user-profile-btn', content: 'E terminamos aqui! Verifique sempre seus acessos e finalize sua sessão neste campo seguro. Aproveite o FinanceiroPro!', skipBeacon: true, placement: 'left' }
];

const MainLayout = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isQuickAddOpen, setQuickAddOpen] = useState(false);
  const [userData, setUserData] = useState<MainLayoutUserData | null>(null);

  // Tutorial state
  const [showTutorial, setShowTutorial] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  
  // Joyride Tour state
  const [runTour, setRunTour] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    const unsub = onSnapshot(doc(db, 'users', currentUser.uid), (docObj) => {
      if (docObj.exists()) {
        setUserData(docObj.data() as MainLayoutUserData);
      }
    });

    const configRepo = new ConfigRepository(currentUser.uid);
    const unsubConfig = configRepo.listenConfig((config) => {
      if (config.showSystemTutorial) setShowTutorial(true);
      else setShowTutorial(false);
    });

    return () => {
      unsub();
      unsubConfig();
    };
  }, [currentUser]);

  const handleCloseTutorial = async () => {
    setShowTutorial(false);
    if (dontShowAgain && currentUser) {
      const configRepo = new ConfigRepository(currentUser.uid);
      await configRepo.updateConfig({ showSystemTutorial: false });
    } else {
      // Começar o Tour Guiado Mágico!
      setShowTutorial(false);
      navigate('/dashboard'); // Garante que partimos do início!
      setTimeout(() => {
        setRunTour(true);
      }, 500);
    }
  };

  const handleJoyrideCallback = async (data: EventData) => {
    const { action, index, status, type } = data;
    const finishedStatuses: string[] = [STATUS.FINISHED, STATUS.SKIPPED];

    // Se apertou Fechar ou Terminou
    if (finishedStatuses.includes(status)) {
      setRunTour(false);
      setQuickAddOpen(false);
      setSidebarOpen(false);
      if (currentUser) {
         const configRepo = new ConfigRepository(currentUser.uid);
         await configRepo.updateConfig({ showSystemTutorial: false });
      }
      return;
    }

    // Controle VIVO nas etapas para ABRIR modal/gavetas antes de focalizar a caixa
    if (type === EVENTS.TOOLTIP || type === EVENTS.STEP_BEFORE) {
      const currentTarget = TOUR_STEPS[index]?.target;
      if (currentTarget === '#quick-add-btn') setQuickAddOpen(true);
      else setQuickAddOpen(false);

      if (currentTarget === '#sidebar') setSidebarOpen(true);
      else setSidebarOpen(false);
    }

    // Avanços de Etapa e transições manuais
    if (type === EVENTS.STEP_AFTER || type === EVENTS.TARGET_NOT_FOUND) {
      const currentStepTarget = TOUR_STEPS[index]?.target;
      
      // Viagem Dinâmica entre Páginas! Se ele clicou Próximo na Sidebar... Vai para /receitas!
      if (currentStepTarget === '#sidebar' && action === ACTIONS.NEXT) {
         setSidebarOpen(false);
         navigate('/receitas');
         return;
      }
      
      // Retrocesso aéreo: Voltou de receitas pro sidebar
      if (currentStepTarget === '#tour-receitas-barra' && action === ACTIONS.PREV) {
         navigate('/dashboard');
         return;
      }
    }
  };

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
  const isActive = (path: string) => location.pathname.includes(path);

  const getPageInfo = () => {
    if (isActive('/dashboard')) return { title: 'Dashboard', subtitle: 'Visão geral do seu núcleo familiar' };
    if (isActive('/receitas')) return { title: 'Receitas', subtitle: 'Acompanhamento de entradas e ganhos' };
    if (isActive('/despesas')) return { title: 'Despesas', subtitle: 'Gestão de contas e pagamentos mensais' };
    if (isActive('/investimentos')) return { title: 'Investimentos', subtitle: 'Gestão estratégica de ativos e evolução patrimonial' };
    if (isActive('/admin')) return { title: 'Ajustes', subtitle: 'Configurações de sistema, perfis e família' };
    return { title: 'Financeiro Pro', subtitle: 'Plataforma integrada de finanças' };
  };

  const getFirstAndLastName = (fullName: string | null | undefined) => {
    if (!fullName) return 'Usuário';
    const parts = fullName.trim().split(' ');
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[parts.length - 1]}`;
  };

  const pageInfo = getPageInfo();
  const displayName = userData?.nome || currentUser?.displayName || 'Usuário';
  const avatarSrc = userData?.photoURL || currentUser?.photoURL || undefined;

  return (
    <div id="app-container">
      
      {/* HEADER MODERNO UNIFICADO */}
      <div className="px-4 lg:px-6 pt-1 z-20 relative mb-6">
        <header id="global-glass-header" className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 p-4 sm:p-5 rounded-b-[24px] xl:rounded-b-[32px] rounded-t-none shadow-md border-b border-x border-white/10 transition-all" style={{ backgroundColor: '#3F4D46' }}>
          <div className="flex flex-col justify-center min-w-0 ml-2">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black !text-white tracking-tight truncate">
              {pageInfo.title}
            </h1>
            <p className="text-[10px] sm:text-[11px] font-bold text-white/70 uppercase tracking-wide mt-0.5 truncate">
              {pageInfo.subtitle}
            </p>
          </div>

          {/* Onde os filtros de cada página vão ser injetados automaticamente */}
          <div id="header-filters-portal" className="flex-1 w-full max-w-2xl xl:mx-4 empty:hidden flex justify-center xl:justify-end"></div>

          <div id="user-profile-btn" className="header-user-profile flex items-center gap-3 bg-white/10 pl-4 pr-1.5 py-1.5 rounded-xl sm:rounded-2xl border border-white/10 shadow-sm cursor-pointer hover:bg-white/20 transition-all shrink-0">
            <div className="flex flex-col text-right">
              <span className="text-xs font-black text-white whitespace-nowrap">
                {getFirstAndLastName(displayName)}
              </span>
              <span className="text-[9px] font-bold text-white/60">Meu Perfil</span>
            </div>
            <div className="user-avatar w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white text-[#3F4D46] flex items-center justify-center font-black text-sm overflow-hidden ring-2 ring-white/20 shadow-sm shrink-0">
              {avatarSrc ? (
                <img src={avatarSrc} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="user-initials">
                  {displayName ? displayName.substring(0, 2).toUpperCase() : '--'}
                </span>
              )}
            </div>
          </div>
        </header>
      </div>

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

      {/* QUICK ADD FAB (Centralizado embaixo quando gaveta fechada) */}
      <button
        id="quick-add-btn"
        onClick={() => setQuickAddOpen(true)}
        className={`fixed bottom-6 lg:bottom-10 left-1/2 -translate-x-1/2 z-[1050] w-14 h-14 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full shadow-[0_8px_30px_rgba(16,185,129,0.5)] flex items-center justify-center text-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${isSidebarOpen ? 'opacity-0 scale-50 pointer-events-none' : 'opacity-100 scale-100'}`}
        aria-label="Adicionar Novo"
      >
        <i className="fa-solid fa-plus"></i>
      </button>

      {/* QUICK ADD MODAL */}
      <QuickAddModal isOpen={isQuickAddOpen} onClose={() => setQuickAddOpen(false)} />

      {/* MAIN CONTENT DIV */}
      <main className="main-content">
        <div id="app-content">
          <Outlet />
        </div>
      </main>

      {/* REACT JOYRIDE: TOUR GUIADO UNCONTROLLED */}
      <Joyride
        steps={TOUR_STEPS}
        run={runTour}
        continuous={true}
        onEvent={handleJoyrideCallback}
        locale={{
          back: 'Anterior',
          close: 'Fechar',
          last: 'Concluir',
          next: 'Próximo',
          skip: 'Pular'
        }}
        options={{
          overlayClickAction: false,
          dismissKeyAction: false,
          skipScroll: false,
          showProgress: true,
          buttons: ['back', 'close', 'primary', 'skip'],
          primaryColor: '#2563eb',
          textColor: '#334155',
          zIndex: 10000,
        }}
        styles={{
          tooltipContainer: {
            textAlign: 'left'
          },
          buttonPrimary: {
            backgroundColor: '#1e293b',
            borderRadius: '12px'
          },
          buttonBack: {
            marginRight: 10
          }
        }}
      />

      {/* SYSTEM TUTORIAL MODAL */}
      {showTutorial && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-fade-in">
          <div className="bg-white rounded-[2rem] w-full max-w-3xl shadow-2xl overflow-hidden animate-slide-up flex flex-col relative" onClick={(e) => e.stopPropagation()}>
            <div className="h-40 bg-gradient-to-tr from-emerald-600 to-blue-600 relative flex items-center justify-center">
               <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-20"></div>
               <div className="w-24 h-24 bg-white/20 backdrop-blur rounded-full flex items-center justify-center border border-white/30 shadow-2xl relative z-10 animate-bounce">
                  <i className="fas fa-rocket text-5xl text-white drop-shadow-md"></i>
               </div>
            </div>

            <div className="p-8 md:p-10 text-center relative">
              <h2 className="text-3xl font-black text-slate-800 mb-4 tracking-tight">Bem-vindo ao FinanceiroPro! 🎉</h2>
              <p className="text-base text-slate-500 leading-relaxed max-w-xl mx-auto font-medium">
                Organize todas as finanças do seu núcleo familiar num só lugar. Controle gastos mensais com clareza, acompanhe investimentos e crie metas para o futuro.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8 mb-8 text-left bg-slate-50 border border-slate-100 p-6 rounded-3xl">
                <div>
                  <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center mb-3">
                    <i className="fas fa-file-invoice-dollar"></i>
                  </div>
                  <h4 className="font-bold text-sm text-slate-700 mb-1">Rotina Mensal</h4>
                  <p className="text-xs text-slate-500">Insira contas e ganhos mensais, acompanhando limites de gastos na aba Despesas.</p>
                </div>
                <div>
                  <div className="w-10 h-10 bg-green-100 text-green-600 rounded-xl flex items-center justify-center mb-3">
                    <i className="fas fa-chart-line"></i>
                  </div>
                  <h4 className="font-bold text-sm text-slate-700 mb-1">Crescimento</h4>
                  <p className="text-xs text-slate-500">Registre sua carteira de investimentos na aba Investir para monitorar a rentabilidade.</p>
                </div>
                <div>
                  <div className="w-10 h-10 bg-purple-100 text-purple-600 rounded-xl flex items-center justify-center mb-3">
                    <i className="fas fa-users"></i>
                  </div>
                  <h4 className="font-bold text-sm text-slate-700 mb-1">Gestão Familiar</h4>
                  <p className="text-xs text-slate-500">Convide o parceiro ou a família e escolham quais partes compartilhar na aba Ajustes.</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-center bg-white px-2">
                <label className="flex items-center gap-3 cursor-pointer group mb-4 sm:mb-0">
                  <input 
                    type="checkbox" 
                    checked={dontShowAgain}
                    onChange={(e) => setDontShowAgain(e.target.checked)}
                    className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" 
                  />
                  <span className="text-sm font-bold text-slate-500 group-hover:text-slate-800 transition-colors">Não mostrar novamente</span>
                </label>
                
                <button 
                  onClick={handleCloseTutorial}
                  className="px-8 py-3.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-2xl shadow-xl shadow-slate-200 transition-all transform hover:-translate-y-1 w-full sm:w-auto"
                >
                  Conhecer Plataforma <i className="fas fa-check ml-2 text-sm"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default MainLayout;
