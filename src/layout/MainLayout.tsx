import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Joyride, STATUS } from 'react-joyride';
import type { EventData, Step } from 'react-joyride';
import { doc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { auth, db } from '../services/firebase';
import { QuickAddModal } from '../components/QuickAddModal';
import { SystemTutorialModal, type SystemTutorialHighlight } from '../components/SystemTutorialModal';
import { ConfigRepository, type UserConfig } from '../services/db/ConfigRepository';
import type { FinanceTutorialKey } from '../utils/financeTutorials';

interface MainLayoutUserData {
  nome?: string;
  name?: string;
  photoURL?: string;
}

interface TutorialModalConfig {
  eyebrow: string;
  title: string;
  description: string;
  highlights: SystemTutorialHighlight[];
  checklistTitle: string;
  checklistDescription: string;
  checklistItems: string[];
  startLabel?: string;
}

interface TutorialConfig {
  route: string;
  settingField: keyof Pick<
    UserConfig,
    | 'showDashboardTutorial'
    | 'showReceitasTutorial'
    | 'showDespesasTutorial'
    | 'showInvestimentosTutorial'
    | 'showCartoesTutorial'
    | 'showSettingsTutorial'
  >;
  steps: Step[];
  modal: TutorialModalConfig;
}

type TutorialFlags = Record<FinanceTutorialKey, boolean>;
type TutorialSeenState = Record<FinanceTutorialKey, boolean>;
type TutorialDismissedState = Partial<Record<FinanceTutorialKey, boolean>>;

const TUTORIAL_STORAGE_KEYS: Record<FinanceTutorialKey, string> = {
  dashboard: 'financeTutorialSeen:dashboard',
  receitas: 'financeTutorialSeen:receitas',
  despesas: 'financeTutorialSeen:despesas',
  investimentos: 'financeTutorialSeen:investimentos',
  cartoes: 'financeTutorialSeen:cartoes',
  configuracoes: 'financeTutorialSeen:configuracoes',
};

const EMPTY_REMOTE_TUTORIAL_FLAGS: TutorialFlags = {
  dashboard: false,
  receitas: false,
  despesas: false,
  investimentos: false,
  cartoes: false,
  configuracoes: false,
};

const DASHBOARD_TOUR_STEPS: Step[] = [
  {
    target: '#tour-dashboard-actions',
    content: 'A página inicial agora funciona como uma capa operacional do financeiro: você entra por grandes botões, como numa planilha principal.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-dashboard-actions',
    content: 'Estes blocos levam direto para Receitas, Despesas, Investimentos, Cartões e Ajustes sem depender do menu lateral.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-assistente',
    content: 'O assistente continua aqui para resumir riscos, oportunidades e chamar sua atenção para o que precisa de decisão.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-chart-fluxo',
    content: 'Os gráficos ficam logo abaixo da home operacional, para análise sem perder a navegação rápida.',
    skipBeacon: true,
    placement: 'top',
  },
];

const RECEITAS_TOUR_STEPS: Step[] = [
  {
    target: '#tour-receitas-guide',
    content: 'Receitas ficou mais didática: primeiro entenda o fluxo, depois filtre, cadastre e revise o histórico.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-receitas-barra',
    content: 'Use esta busca para localizar ganhos anteriores por nome, origem ou descrição.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-receitas-nova',
    content: 'Este é o atalho principal para lançar uma nova entrada financeira.',
    skipBeacon: true,
    placement: 'left',
  },
  {
    target: '#tour-receitas-tabela',
    content: 'Toda a lista do período filtrado aparece aqui, com versão desktop e mobile mais legíveis.',
    skipBeacon: true,
    placement: 'top',
  },
];

const DESPESAS_TOUR_STEPS: Step[] = [
  {
    target: '#tour-despesas-guide',
    content: 'Despesas agora deixa mais claro o que fazer primeiro: buscar, lançar gasto, pagar fatura ou conciliar PDF.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-despesas-actions',
    content: 'Aqui ficam as ações centrais da rotina de gastos, separadas por contexto e com prioridade visual.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-despesas-table',
    content: 'O histórico consolidado do período filtrado fica nesta área, com leitura melhor em desktop e celular.',
    skipBeacon: true,
    placement: 'top',
  },
];

const INVESTIMENTOS_TOUR_STEPS: Step[] = [
  {
    target: '#tour-investimentos-guide',
    content: 'Investimentos foi pensado como uma mesa de operação: você alterna entre aportes, carteira, rendimentos, vendas e evolução.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-investimentos-tabs',
    content: 'Estas abas organizam a jornada inteira da carteira sem misturar aportes, eventos e visão patrimonial.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tab-aportes',
    content: 'O primeiro bloco concentra os aportes recentes, indicadores rápidos e cadastro de novos investimentos.',
    skipBeacon: true,
    placement: 'top',
  },
];

const CARTOES_TOUR_STEPS: Step[] = [
  {
    target: '#tour-cartoes-guide',
    content: 'Cartões virou uma área mais visual, com foco em limite, fatura e leitura rápida da operação de crédito.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-cartoes-new',
    content: 'Por aqui você vai abrir o cadastro de um novo cartão quando a operação estiver pronta.',
    skipBeacon: true,
    placement: 'left',
  },
  {
    target: '#tour-cartoes-grid',
    content: 'Cada cartão mostra limite, uso e datas relevantes em formato mais próximo de um painel financeiro moderno.',
    skipBeacon: true,
    placement: 'top',
  },
];

const SETTINGS_TOUR_STEPS: Step[] = [
  {
    target: '#tour-config-guide',
    content: 'Ajustes reúne perfil, metas, família, cartões, notificações, tutoriais e segurança num único centro de comando.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-tabs',
    content: 'As abas separam bem cada frente administrativa para você não se perder no volume de opções.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-tutorials',
    content: 'Aqui você controla quais páginas ainda devem mostrar explicação ao entrar e também alterna o tema visual.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-config-backup',
    content: 'No final você mantém a parte de backup e proteção de dados, essencial para um módulo financeiro.',
    skipBeacon: true,
    placement: 'top',
  },
];

const TUTORIAL_CONFIGS: Record<FinanceTutorialKey, TutorialConfig> = {
  dashboard: {
    route: '/dashboard',
    settingField: 'showDashboardTutorial',
    steps: DASHBOARD_TOUR_STEPS,
    modal: {
      eyebrow: 'Página inicial guiada',
      title: 'Entre no financeiro pelos botões principais, como na planilha.',
      description: 'A home do sistema agora ficou mais operacional: você acessa a área certa em um clique e ainda mantém os indicadores logo abaixo.',
      highlights: [
        { icon: 'fa-table-cells-large', title: 'Entrada simples', text: 'Use blocos grandes para ir direto à rotina que precisa executar.' },
        { icon: 'fa-bolt', title: 'Ação rápida', text: 'Receitas, despesas, investimentos, cartões e ajustes ficam visíveis na capa.' },
        { icon: 'fa-chart-line', title: 'Análise no mesmo lugar', text: 'Os gráficos continuam por perto para apoiar a decisão.' },
      ],
      checklistTitle: 'O que o tour mostra no início',
      checklistDescription: 'Em poucos passos, você entende a nova capa operacional do financeiro.',
      checklistItems: [
        'Onde ficam os botões principais do sistema.',
        'Como usar o início como tela base da rotina.',
        'Onde o assistente financeiro continua aparecendo.',
        'Como acessar a análise logo abaixo sem perder agilidade.',
      ],
      startLabel: 'Começar tour do início',
    },
  },
  receitas: {
    route: '/receitas',
    settingField: 'showReceitasTutorial',
    steps: RECEITAS_TOUR_STEPS,
    modal: {
      eyebrow: 'Receitas guiadas',
      title: 'Cadastre, filtre e revise seus ganhos com menos atrito.',
      description: 'A tela de receitas agora explica melhor o fluxo de busca, cadastro e revisão do histórico, tanto no desktop quanto no celular.',
      highlights: [
        { icon: 'fa-magnifying-glass-dollar', title: 'Busca rápida', text: 'Localize receitas antigas por descrição sem se perder no histórico.' },
        { icon: 'fa-plus', title: 'Cadastro evidente', text: 'A nova receita fica exposta como ação principal da tela.' },
        { icon: 'fa-table-list', title: 'Histórico legível', text: 'A lista do período ficou mais clara para leitura e operação.' },
      ],
      checklistTitle: 'O que o tour mostra em receitas',
      checklistDescription: 'Uma passada rápida pela busca, ação principal e histórico consolidado.',
      checklistItems: [
        'Onde buscar receitas já lançadas.',
        'Como abrir um novo lançamento.',
        'Onde revisar os registros filtrados do período.',
      ],
      startLabel: 'Começar tour das receitas',
    },
  },
  despesas: {
    route: '/despesas',
    settingField: 'showDespesasTutorial',
    steps: DESPESAS_TOUR_STEPS,
    modal: {
      eyebrow: 'Despesas guiadas',
      title: 'Controle gastos, faturas e conciliação em uma única área.',
      description: 'A página de despesas ficou mais orientada à ação, separando bem busca, novos gastos, pagamento de fatura e importação de PDF.',
      highlights: [
        { icon: 'fa-receipt', title: 'Rotina central', text: 'Toda a operação mensal de gastos começa nesta tela.' },
        { icon: 'fa-file-pdf', title: 'Conciliação visível', text: 'O caminho do PDF não fica escondido no meio da interface.' },
        { icon: 'fa-credit-card', title: 'Fatura no contexto', text: 'Pagar fatura aparece junto do restante da rotina financeira.' },
      ],
      checklistTitle: 'O que o tour mostra em despesas',
      checklistDescription: 'Você vê a área de ações e a tabela principal com um fluxo mais claro.',
      checklistItems: [
        'Onde pesquisar despesas já registradas.',
        'Como lançar um gasto ou pagar uma fatura.',
        'Onde acompanhar o histórico do período selecionado.',
      ],
      startLabel: 'Começar tour das despesas',
    },
  },
  investimentos: {
    route: '/investimentos',
    settingField: 'showInvestimentosTutorial',
    steps: INVESTIMENTOS_TOUR_STEPS,
    modal: {
      eyebrow: 'Investimentos guiados',
      title: 'Organize a carteira como uma mesa de operação mais moderna.',
      description: 'A tela foi pensada para separar bem aportes, carteira, eventos, vendas e evolução, sem misturar tarefas operacionais com visão patrimonial.',
      highlights: [
        { icon: 'fa-sack-dollar', title: 'Aportes claros', text: 'Cadastre novos aportes sem confundir com rendimentos ou vendas.' },
        { icon: 'fa-chart-pie', title: 'Carteira visível', text: 'Veja posição, distribuição e indicadores em áreas separadas.' },
        { icon: 'fa-arrow-right-arrow-left', title: 'Fluxo completo', text: 'Rendimento e venda seguem como etapas distintas da jornada.' },
      ],
      checklistTitle: 'O que o tour mostra em investimentos',
      checklistDescription: 'Uma leitura rápida da navegação por abas e do primeiro bloco operacional.',
      checklistItems: [
        'Como navegar entre aportes, carteira, eventos e evolução.',
        'Onde registrar as movimentações principais.',
        'Onde começar a ler o painel de investimentos.',
      ],
      startLabel: 'Começar tour dos investimentos',
    },
  },
  cartoes: {
    route: '/cartoes',
    settingField: 'showCartoesTutorial',
    steps: CARTOES_TOUR_STEPS,
    modal: {
      eyebrow: 'Cartões guiados',
      title: 'Visualize limite e operação de crédito com mais clareza.',
      description: 'Cartões ganhou uma apresentação mais próxima de um painel bancário, com foco em leitura rápida de limite e fatura.',
      highlights: [
        { icon: 'fa-credit-card', title: 'Visual forte', text: 'Cada cartão aparece como peça principal de leitura, não só como linha de tabela.' },
        { icon: 'fa-gauge-high', title: 'Uso visível', text: 'A barra de consumo mostra rapidamente o nível de atenção exigido.' },
        { icon: 'fa-calendar-days', title: 'Datas críticas', text: 'Fechamento e vencimento aparecem junto da operação do cartão.' },
      ],
      checklistTitle: 'O que o tour mostra em cartões',
      checklistDescription: 'Você entende a área do novo cartão e a leitura do grid principal.',
      checklistItems: [
        'Onde ficará o cadastro de novos cartões.',
        'Como ler limite, uso e datas de cada cartão.',
        'Onde a mesa de crédito tende a evoluir nas próximas etapas.',
      ],
      startLabel: 'Começar tour dos cartões',
    },
  },
  configuracoes: {
    route: '/configuracoes',
    settingField: 'showSettingsTutorial',
    steps: SETTINGS_TOUR_STEPS,
    modal: {
      eyebrow: 'Ajustes guiados',
      title: 'Centralize perfil, regras e proteção dos seus dados.',
      description: 'A área de ajustes agora também passa a concentrar tema visual e controle dos tutoriais por página, além do restante da configuração administrativa.',
      highlights: [
        { icon: 'fa-sliders', title: 'Centro de comando', text: 'As abas reúnem perfil, financeiro, família, cartões, notificações e segurança.' },
        { icon: 'fa-circle-half-stroke', title: 'Tema persistido', text: 'O modo visual agora faz parte da experiência da conta.' },
        { icon: 'fa-shield-halved', title: 'Tutoriais e backup', text: 'Você controla onboarding e proteção de dados no mesmo lugar.' },
      ],
      checklistTitle: 'O que o tour mostra nos ajustes',
      checklistDescription: 'Uma visão curta das abas principais e dos novos controles de experiência.',
      checklistItems: [
        'Como navegar entre as abas administrativas.',
        'Onde ajustar o tema e os tutoriais do sistema.',
        'Onde manter backup e ações sensíveis da conta.',
      ],
      startLabel: 'Começar tour dos ajustes',
    },
  },
};

const getTutorialKeyFromPath = (pathname: string): FinanceTutorialKey | null => {
  if (pathname.includes('/receitas')) return 'receitas';
  if (pathname.includes('/despesas')) return 'despesas';
  if (pathname.includes('/investimentos')) return 'investimentos';
  if (pathname.includes('/cartoes')) return 'cartoes';
  if (pathname.includes('/configuracoes') || pathname.includes('/admin')) return 'configuracoes';
  if (pathname.includes('/dashboard')) return 'dashboard';
  return null;
};

const getInitialTutorialSeenState = (): TutorialSeenState => ({
  dashboard: localStorage.getItem(TUTORIAL_STORAGE_KEYS.dashboard) === 'true',
  receitas: localStorage.getItem(TUTORIAL_STORAGE_KEYS.receitas) === 'true',
  despesas: localStorage.getItem(TUTORIAL_STORAGE_KEYS.despesas) === 'true',
  investimentos: localStorage.getItem(TUTORIAL_STORAGE_KEYS.investimentos) === 'true',
  cartoes: localStorage.getItem(TUTORIAL_STORAGE_KEYS.cartoes) === 'true',
  configuracoes: localStorage.getItem(TUTORIAL_STORAGE_KEYS.configuracoes) === 'true',
});

const MainLayout = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isQuickAddOpen, setQuickAddOpen] = useState(false);
  const [userData, setUserData] = useState<MainLayoutUserData | null>(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('financeiroDarkMode') === 'true');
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
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('financeiroDarkMode', String(darkMode));
  }, [darkMode]);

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
    return () => window.removeEventListener('finance:open-tutorial', handler as EventListener);
  }, [currentTutorialKey, location.pathname, navigate]);

  useEffect(() => {
    if (isSidebarOpen) {
      document.body.classList.add('sidebar-open');
    } else {
      document.body.classList.remove('sidebar-open');
    }
  }, [isSidebarOpen]);

  const markTutorialSeenLocally = useCallback((tutorialKey: FinanceTutorialKey) => {
    localStorage.setItem(TUTORIAL_STORAGE_KEYS[tutorialKey], 'true');
    setFallbackTutorialSeen((current) => ({ ...current, [tutorialKey]: true }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    const nextDarkMode = !darkMode;
    setDarkMode(nextDarkMode);

    if (!currentUser) return;
    void new ConfigRepository(currentUser.uid)
      .updateConfig({ tema: nextDarkMode ? 'dark' : 'light' })
      .catch((error) => console.error('Erro ao salvar tema do financeiro:', error));
  }, [currentUser, darkMode]);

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

  const toggleSidebar = () => {
    setSidebarOpen((current) => !current);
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
    if (isActive('/dashboard')) return { title: 'Início', subtitle: 'Central de entrada e visão rápida do seu financeiro' };
    if (isActive('/receitas')) return { title: 'Receitas', subtitle: 'Acompanhamento de entradas e ganhos' };
    if (isActive('/despesas')) return { title: 'Despesas', subtitle: 'Gestão de gastos, contas e faturas' };
    if (isActive('/investimentos')) return { title: 'Investimentos', subtitle: 'Carteira, aportes, eventos e evolução patrimonial' };
    if (isActive('/cartoes')) return { title: 'Cartões', subtitle: 'Limites, uso de crédito e operação das faturas' };
    if (isActive('/configuracoes') || isActive('/admin')) return { title: 'Ajustes', subtitle: 'Perfil, família, metas, tutoriais e segurança' };
    return { title: 'Financeiro Pro', subtitle: 'Plataforma integrada de finanças' };
  };

  const getFirstAndLastName = (fullName: string | null | undefined) => {
    if (!fullName) return 'Usuário';
    const parts = fullName.trim().split(' ');
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[parts.length - 1]}`;
  };

  const pageInfo = getPageInfo();
  const displayName = userData?.nome || userData?.name || currentUser?.displayName || 'Usuário';
  const avatarSrc = userData?.photoURL || currentUser?.photoURL || undefined;
  const currentPageTutorialKey = currentTutorialKey || 'dashboard';

  return (
    <div id="app-container">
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

      <div className="px-4 lg:px-6 pt-1 z-20 relative mb-6">
        <header
          id="global-glass-header"
          className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 p-4 sm:p-5 rounded-b-[24px] xl:rounded-b-[32px] rounded-t-none shadow-md border-b border-x border-white/10 transition-all"
          style={{ backgroundColor: darkMode ? '#111827' : '#3F4D46' }}
        >
          <div className="flex flex-col justify-center min-w-0 ml-2">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black !text-white tracking-tight truncate">{pageInfo.title}</h1>
            <p className="text-[10px] sm:text-[11px] font-bold text-white/70 uppercase tracking-wide mt-0.5 truncate">{pageInfo.subtitle}</p>
          </div>

          <div id="header-filters-portal" className="flex-1 w-full max-w-2xl xl:mx-4 empty:hidden flex justify-center xl:justify-end"></div>

          <div
            id="user-profile-btn"
            className="header-user-profile flex items-center gap-3 bg-white/10 pl-4 pr-1.5 py-1.5 rounded-xl sm:rounded-2xl border border-white/10 shadow-sm shrink-0"
          >
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('finance:open-tutorial', { detail: { tutorial: currentPageTutorialKey } }))}
              title="Abrir tutorial desta página"
              className="hidden md:flex items-center gap-2 text-xs font-black text-white/60 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-xl transition-all"
            >
              <i className="fa-solid fa-circle-question"></i>
              <span>Tutorial</span>
            </button>
            <button
              onClick={toggleDarkMode}
              title="Alternar modo escuro"
              className="hidden md:flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all"
            >
              <i className={`fa-solid ${darkMode ? 'fa-sun' : 'fa-moon'} text-sm`}></i>
            </button>
            <button
              onClick={toggleSidebar}
              title="Abrir menu"
              className="hidden md:flex items-center gap-2 text-xs font-black text-white/60 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-xl transition-all"
            >
              <i className="fa-solid fa-bars-staggered"></i>
              <span>Menu</span>
            </button>
            <div className="flex flex-col text-right">
              <span className="text-xs font-black text-white whitespace-nowrap">{getFirstAndLastName(displayName)}</span>
              <span className="text-[9px] font-bold text-white/60">Minha conta</span>
            </div>
            <div className="user-avatar w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white text-[#3F4D46] flex items-center justify-center font-black text-sm overflow-hidden ring-2 ring-white/20 shadow-sm shrink-0">
              {avatarSrc ? <img src={avatarSrc} alt="Avatar" className="w-full h-full object-cover" /> : <span>{displayName ? displayName.substring(0, 2).toUpperCase() : '--'}</span>}
            </div>
          </div>
        </header>
      </div>

      <div id="sidebarOverlay" className={`sidebar-overlay ${isSidebarOpen ? 'visible' : ''}`} onClick={() => setSidebarOpen(false)}></div>

      <aside id="sidebar" className="sidebar">
        <nav className="grid grid-cols-3 gap-2 w-full">
          <button onClick={() => navRoute('/dashboard')} id="nav-dashboard" className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/dashboard') ? 'active' : ''}`}><i className="fa-solid fa-house-chimney text-lg mb-1"></i><span className="text-[9px] font-bold">Início</span></button>
          <button onClick={() => navRoute('/receitas')} id="nav-receitas" className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/receitas') ? 'active' : ''}`}><i className="fa-solid fa-arrow-up-right-dots text-lg mb-1"></i><span className="text-[9px] font-bold">Receitas</span></button>
          <button onClick={() => navRoute('/despesas')} id="nav-despesas" className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/despesas') ? 'active' : ''}`}><i className="fa-solid fa-file-invoice-dollar text-lg mb-1"></i><span className="text-[9px] font-bold">Despesas</span></button>
          <button onClick={() => navRoute('/investimentos')} id="nav-investimentos" className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/investimentos') ? 'active' : ''}`}><i className="fa-solid fa-chart-line text-lg mb-1"></i><span className="text-[9px] font-bold">Investir</span></button>
          <button onClick={() => navRoute('/cartoes')} id="nav-cartoes" className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/cartoes') ? 'active' : ''}`}><i className="fa-solid fa-credit-card text-lg mb-1"></i><span className="text-[9px] font-bold">Cartões</span></button>
          <button onClick={() => navRoute('/configuracoes')} id="nav-configuracoes" className={`nav-item nav-btn flex flex-col items-center p-3 rounded-2xl ${isActive('/configuracoes') || isActive('/admin') ? 'active' : ''}`}><i className="fa-solid fa-gear text-lg mb-1"></i><span className="text-[9px] font-bold">Ajustes</span></button>
          <button id="logoutBtn" onClick={handleLogout} className="nav-btn flex flex-col items-center p-3 rounded-2xl text-red-400 hover:text-red-300"><i className="fa-solid fa-right-from-bracket text-lg mb-1"></i><span className="text-[9px] font-bold">Sair</span></button>
        </nav>
      </aside>

      <button id="mobileMenuBtn" className="text-white" onClick={toggleSidebar}>
        <i className="fa-solid fa-bars-staggered"></i>
      </button>

      <button
        id="quick-add-btn"
        onClick={() => setQuickAddOpen(true)}
        className={`fixed bottom-6 lg:bottom-10 left-1/2 -translate-x-1/2 z-[1050] w-14 h-14 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full shadow-[0_8px_30px_rgba(16,185,129,0.5)] flex items-center justify-center text-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${isSidebarOpen ? 'opacity-0 scale-50 pointer-events-none' : 'opacity-100 scale-100'}`}
        aria-label="Adicionar Novo"
      >
        <i className="fa-solid fa-plus"></i>
      </button>

      <QuickAddModal isOpen={isQuickAddOpen} onClose={() => setQuickAddOpen(false)} />

      <main className="main-content">
        <div id="app-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default MainLayout;
