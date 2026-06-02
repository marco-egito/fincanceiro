import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Joyride, STATUS } from 'react-joyride';
import type { EventData } from 'react-joyride';
import { doc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { auth, db } from '../services/firebase';
import { QuickAddModal } from '../components/QuickAddModal';
import { SystemTutorialModal } from '../components/SystemTutorialModal';
import { ConfigRepository, type UserConfig } from '../services/db/ConfigRepository';
import { processarRecorrencias } from '../services/db/recorrenciasService';
import type { FinanceTutorialKey } from '../utils/financeTutorials';

import { AppHeader } from '../components/layout/AppHeader';
import { AppSidebar } from '../components/layout/AppSidebar';
import { BottomBar } from '../components/layout/BottomBar';
import { CommandPalette } from '../components/CommandPalette';
import { DynamicIslandTimer } from '../components/layout/DynamicIslandTimer';
import { NotificationPoller } from '../components/layout/NotificationPoller';

interface MainLayoutUserData {
  nome?: string;
  name?: string;
  photoURL?: string;
}

import {
  TUTORIAL_STORAGE_KEYS,
  EMPTY_REMOTE_TUTORIAL_FLAGS,
  TUTORIAL_CONFIGS,
  getTutorialKeyFromPath,
  getInitialTutorialSeenState,
  type TutorialFlags,
  type TutorialSeenState,
  type TutorialDismissedState,
} from './tutorialConfig';

const MainLayout = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem('sidebarCollapsed') === 'true');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isQuickAddOpen, setQuickAddOpen] = useState(false);
  const [userData, setUserData] = useState<MainLayoutUserData | null>(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('financeiroDarkMode') === 'true');

  // Estados dos tutoriais
  const [configLoaded, setConfigLoaded] = useState(false);
  const [remoteTutorialFlags, setRemoteTutorialFlags] = useState<TutorialFlags>(EMPTY_REMOTE_TUTORIAL_FLAGS);
  const [fallbackTutorialSeen, setFallbackTutorialSeen] = useState<TutorialSeenState>(() => getInitialTutorialSeenState());
  const [showTutorialKey, setShowTutorialKey] = useState<FinanceTutorialKey | null>(null);
  const [runTutorialKey, setRunTutorialKey] = useState<FinanceTutorialKey | null>(null);
  const [forcedTutorialKey, setForcedTutorialKey] = useState<FinanceTutorialKey | null>(null);
  const [tutorialDismissedSession, setTutorialDismissedSession] = useState<TutorialDismissedState>({});
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const currentTutorialKey = getTutorialKeyFromPath(location.pathname);
  const showTutorial = showTutorialKey ? TUTORIAL_CONFIGS[showTutorialKey] : null;
  const runningTutorial = runTutorialKey ? TUTORIAL_CONFIGS[runTutorialKey] : null;

  useEffect(() => {
    if (!currentUser) {
      setUserData(null);
      setConfigLoaded(false);
      setRemoteTutorialFlags(EMPTY_REMOTE_TUTORIAL_FLAGS);
      setShowTutorialKey(null);
      setRunTutorialKey(null);
      setForcedTutorialKey(null);
      setTutorialDismissedSession({});
      return;
    }

    const unsubUser = onSnapshot(doc(db, 'users', currentUser.uid), (docObj) => {
      if (docObj.exists()) {
        setUserData(docObj.data() as MainLayoutUserData);
      } else {
        setUserData(null);
      }
    });

    const configRepo = new ConfigRepository(currentUser.uid);
    const unsubConfig = configRepo.listenConfig((config) => {
      setConfigLoaded(true);
      setDarkMode(config.tema === 'dark');
      setRemoteTutorialFlags({
        dashboard: config.showDashboardTutorial ?? config.showSystemTutorial ?? true,
        receitas: config.showReceitasTutorial ?? true,
        despesas: config.showDespesasTutorial ?? true,
        investimentos: config.showInvestimentosTutorial ?? true,
        cartoes: config.showCartoesTutorial ?? true,
        configuracoes: config.showSettingsTutorial ?? true,
      });
    });

    return () => {
      unsubUser();
      unsubConfig();
    };
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    void processarRecorrencias(currentUser.uid).catch((err) => {
      console.error('Erro ao processar recorrências no MainLayout:', err);
    });
  }, [currentUser]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('financeiroDarkMode', String(darkMode));
  }, [darkMode]);

  // Effects dos tutoriais
  useEffect(() => {
    if (!configLoaded) return;
    if (!currentTutorialKey) {
      setShowTutorialKey(null);
      return;
    }

    if (forcedTutorialKey) {
      setShowTutorialKey(forcedTutorialKey);
      return;
    }

    const shouldShow = remoteTutorialFlags[currentTutorialKey];
    const seenLocally = fallbackTutorialSeen[currentTutorialKey];
    const dismissedInSession = Boolean(tutorialDismissedSession[currentTutorialKey]);

    setShowTutorialKey(shouldShow && !seenLocally && !dismissedInSession ? currentTutorialKey : null);
  }, [configLoaded, currentTutorialKey, fallbackTutorialSeen, forcedTutorialKey, remoteTutorialFlags, tutorialDismissedSession]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ tutorial?: FinanceTutorialKey }>).detail;
      const requestedTutorialKey = detail?.tutorial || currentTutorialKey || 'dashboard';
      const requestedRoute = TUTORIAL_CONFIGS[requestedTutorialKey].route;

      setDontShowAgain(false);
      setForcedTutorialKey(requestedTutorialKey);
      setTutorialDismissedSession((current) => ({ ...current, [requestedTutorialKey]: false }));
      setShowTutorialKey(requestedTutorialKey);

      if (!location.pathname.includes(requestedRoute)) {
        navigate(requestedRoute);
      }
    };

    window.addEventListener('finance:open-tutorial', handler as EventListener);
    
    const memoryClearHandler = () => {
      setFallbackTutorialSeen(getInitialTutorialSeenState());
      setTutorialDismissedSession({});
    };
    window.addEventListener('finance:clear-tutorial-memory', memoryClearHandler);
    
    return () => {
      window.removeEventListener('finance:open-tutorial', handler as EventListener);
      window.removeEventListener('finance:clear-tutorial-memory', memoryClearHandler);
    };
  }, [currentTutorialKey, location.pathname, navigate]);

  const markTutorialSeenLocally = useCallback((tutorialKey: FinanceTutorialKey) => {
    localStorage.setItem(TUTORIAL_STORAGE_KEYS[tutorialKey], 'true');
    setFallbackTutorialSeen((current) => ({ ...current, [tutorialKey]: true }));
  }, []);

  const handleDismissTutorial = async () => {
    if (!showTutorialKey) return;

    const tutorialKey = showTutorialKey;
    const tutorialField = TUTORIAL_CONFIGS[tutorialKey].settingField;
    setShowTutorialKey(null);
    setForcedTutorialKey(null);
    setTutorialDismissedSession((current) => ({ ...current, [tutorialKey]: true }));
    markTutorialSeenLocally(tutorialKey);

    if (!dontShowAgain || !currentUser) return;

    const patch: Partial<UserConfig> = { [tutorialField]: false };
    if (tutorialKey === 'dashboard') patch.showSystemTutorial = false;
    setRemoteTutorialFlags((current) => ({ ...current, [tutorialKey]: false }));
    await new ConfigRepository(currentUser.uid).updateConfig(patch);
  };

  const handleStartTutorial = () => {
    if (!showTutorialKey) return;

    const tutorialKey = showTutorialKey;
    setShowTutorialKey(null);
    setForcedTutorialKey(null);
    setTutorialDismissedSession((current) => ({ ...current, [tutorialKey]: true }));
    markTutorialSeenLocally(tutorialKey);
    setSidebarOpen(false);
    navigate(TUTORIAL_CONFIGS[tutorialKey].route);
    window.setTimeout(() => setRunTutorialKey(tutorialKey), 320);
  };

  const handleJoyrideEvent = useCallback(
    async (data: EventData) => {
      // Broadcast joyride events so pages can auto-switch tabs if needed
      // Do not broadcast if the user is trying to close/skip the tour, to prevent ghost advances
      if ((data.type === 'step:after' || data.type === 'step:before') && data.action !== 'close' && data.action !== 'skip') {
        window.dispatchEvent(new CustomEvent('finance:joyride-step', { detail: { target: data.step?.target, type: data.type } }));
      }

      if (!runTutorialKey) return;
      if (data.status !== STATUS.FINISHED && data.status !== STATUS.SKIPPED) return;

      const tutorialKey = runTutorialKey;
      const tutorialField = TUTORIAL_CONFIGS[tutorialKey].settingField;
      setRunTutorialKey(null);
      setDontShowAgain(false);
      markTutorialSeenLocally(tutorialKey);
      setRemoteTutorialFlags((current) => ({ ...current, [tutorialKey]: false }));

      if (!currentUser) return;
      const patch: Partial<UserConfig> = { [tutorialField]: false };
      if (tutorialKey === 'dashboard') patch.showSystemTutorial = false;
      await new ConfigRepository(currentUser.uid).updateConfig(patch);
    },
    [currentUser, markTutorialSeenLocally, runTutorialKey]
  );

  const toggleDarkMode = useCallback(() => {
    const nextDarkMode = !darkMode;
    setDarkMode(nextDarkMode);

    if (!currentUser) return;
    void new ConfigRepository(currentUser.uid)
      .updateConfig({ tema: nextDarkMode ? 'dark' : 'light' })
      .catch((error) => console.error('Erro ao salvar tema do financeiro:', error));
  }, [currentUser, darkMode]);

  const toggleSidebarCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('sidebarCollapsed', String(next));
      return next;
    });
  }, []);

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname.includes(path);

  const getPageInfo = () => {
    if (isActive('/dashboard')) return { title: 'Início', subtitle: 'Central de entrada e visão rápida do seu financeiro' };
    if (isActive('/receitas')) return { title: 'Receitas', subtitle: 'Acompanhamento de entradas e ganhos' };
    if (isActive('/despesas')) return { title: 'Despesas', subtitle: 'Gestão de gastos, contas e faturas' };
    if (isActive('/investimentos')) return { title: 'Investimentos', subtitle: 'Carteira, aportes, eventos e evolução patrimonial' };
    if (isActive('/cartoes')) return { title: 'Cartões', subtitle: 'Limites, uso de crédito e operação das faturas' };
    if (isActive('/configuracoes') || isActive('/admin')) return { title: 'Ajustes', subtitle: 'Perfil, família, metas, tutoriais e segurança' };
    return { title: 'Financeiro Pro', subtitle: 'Plataforma integrada de finanças' };
  };

  const pageInfo = getPageInfo();
  const displayName = userData?.nome || userData?.name || currentUser?.displayName || 'Usuário';
  const avatarSrc = userData?.photoURL || currentUser?.photoURL || undefined;

  return (
    <div id="app-container" className={isCollapsed ? 'sidebar-collapsed' : ''}>
      <Joyride
        run={Boolean(runTutorialKey)}
        steps={runningTutorial?.steps || []}
        onEvent={handleJoyrideEvent}
        continuous
        scrollToFirstStep
        locale={{
          back: 'Anterior',
          close: 'Fechar',
          last: 'Finalizar',
          next: 'Próximo',
          nextWithProgress: 'Próximo ({current}/{total})',
          skip: 'Pular tour',
        }}
        options={{
          zIndex: 1400,
          showProgress: true,
          primaryColor: '#2563eb',
          overlayColor: 'rgba(15, 23, 42, 0.62)',
          arrowColor: '#ffffff',
          backgroundColor: '#ffffff',
          textColor: '#0f172a',
          width: 420,
        }}
      />

      {showTutorial && (
        <SystemTutorialModal
          eyebrow={showTutorial.modal.eyebrow}
          title={showTutorial.modal.title}
          description={showTutorial.modal.description}
          highlights={showTutorial.modal.highlights}
          checklistTitle={showTutorial.modal.checklistTitle}
          checklistDescription={showTutorial.modal.checklistDescription}
          checklistItems={showTutorial.modal.checklistItems}
          startLabel={showTutorial.modal.startLabel}
          dontShowAgain={dontShowAgain}
          onDontShowAgainChange={setDontShowAgain}
          onDismiss={() => void handleDismissTutorial()}
          onStart={handleStartTutorial}
        />
      )}

      <DynamicIslandTimer />
      <NotificationPoller />

      <AppHeader
        pageTitle={pageInfo.title}
        pageSubtitle={pageInfo.subtitle}
        darkMode={darkMode}
        displayNameFallback={displayName}
        photoURLFallback={avatarSrc}
        onToggleDarkMode={toggleDarkMode}
        onOpenPalette={() => setIsPaletteOpen(true)}
      />

      <div id="sidebarOverlay" className={`sidebar-overlay ${isSidebarOpen ? 'visible' : ''}`} onClick={() => setSidebarOpen(false)}></div>

      <AppSidebar
        isCollapsed={isCollapsed}
        isMobileOpen={isSidebarOpen}
        onToggleCollapse={toggleSidebarCollapse}
        onCloseMobile={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      <main className="main-content">
        <div id="app-content">
          <Outlet />
        </div>
      </main>

      <BottomBar onMenuClick={() => setSidebarOpen(true)} />

      <button
        id="quick-add-btn"
        onClick={() => setQuickAddOpen(true)}
        className={`fixed bottom-[90px] lg:bottom-10 left-1/2 -translate-x-1/2 z-[1050] w-14 h-14 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full shadow-[0_8px_30px_rgba(16,185,129,0.5)] flex items-center justify-center text-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${isSidebarOpen ? 'opacity-0 scale-50 pointer-events-none' : 'opacity-100 scale-100'}`}
        aria-label="Adicionar Novo"
      >
        <i className="fa-solid fa-plus"></i>
      </button>

      <QuickAddModal isOpen={isQuickAddOpen} onClose={() => setQuickAddOpen(false)} />

      <CommandPalette isOpen={isPaletteOpen} onClose={() => setIsPaletteOpen(false)} />
    </div>
  );
};

export default MainLayout;
