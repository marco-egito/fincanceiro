import { Step } from 'react-joyride';
import type { FinanceTutorialKey } from '../utils/financeTutorials';
import type { SystemTutorialHighlight } from '../components/SystemTutorialModal';
import type { UserConfig } from '../services/db/ConfigRepository';

export interface TutorialModalConfig {
  eyebrow: string;
  title: string;
  description: string;
  highlights: SystemTutorialHighlight[];
  checklistTitle: string;
  checklistDescription: string;
  checklistItems: string[];
  startLabel?: string;
}

export interface TutorialConfig {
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

export type TutorialFlags = Record<FinanceTutorialKey, boolean>;
export type TutorialSeenState = Record<FinanceTutorialKey, boolean>;
export type TutorialDismissedState = Partial<Record<FinanceTutorialKey, boolean>>;

export const TUTORIAL_STORAGE_KEYS: Record<FinanceTutorialKey, string> = {
  dashboard: 'financeTutorialSeen:dashboard',
  receitas: 'financeTutorialSeen:receitas',
  despesas: 'financeTutorialSeen:despesas',
  investimentos: 'financeTutorialSeen:investimentos',
  cartoes: 'financeTutorialSeen:cartoes',
  configuracoes: 'financeTutorialSeen:configuracoes',
};

export const EMPTY_REMOTE_TUTORIAL_FLAGS: TutorialFlags = {
  dashboard: false,
  receitas: false,
  despesas: false,
  investimentos: false,
  cartoes: false,
  configuracoes: false,
};

// ── Roteiros dos Tours ──────────────────────────────────────────────────────

const DASHBOARD_TOUR_STEPS: Step[] = [
  {
    target: 'body',
    content: 'Bem-vindo ao Painel Financeiro! Aqui você tem a visão geral de como está a saúde do seu bolso neste mês.',
    skipBeacon: true,
    placement: 'center',
  },
  {
    target: '#header-filters-portal',
    content: 'Toda a tela obedece a estes filtros! Você pode trocar o mês, o ano e também filtrar por contas específicas da sua família.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#user-profile-btn',
    content: 'No seu perfil, você encontra atalhos rápidos: a Busca Global (Ctrl+K), o botão de Modo Escuro (clique no sol/lua para descansar a visão) e o menu da sua conta.',
    skipBeacon: true,
    placement: 'bottom-end',
  },
  {
    target: '#tour-dashboard-export',
    content: 'A qualquer momento, você pode exportar a fotografia deste mês clicando neste botão para gerar um relatório em formato PDF.',
    skipBeacon: true,
    placement: 'left',
  },
  {
    target: '#tour-dashboard-actions',
    content: 'Estes grandes botões são os seus atalhos operacionais. Use eles para pular direto para o lançamento de receitas, despesas ou gestão de cartões.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-smart-actions',
    content: 'Com base no seu cenário, o sistema pode sugerir Próximos Passos (como quitar pendências ou revisar cartões com limite estourado).',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-assistente',
    content: 'O Assistente Inteligente fica sempre de olho nas suas contas para gerar alertas, resumos e insights em texto puro.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-dashboard-orcamentos',
    content: 'Termômetro do Mês: Acompanhe de perto as categorias com Orçamentos Ativos. As barras mostram em tempo real a % do limite que você já consumiu, antes que estoure!',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-cards',
    content: 'Nos painéis superiores, você encontra o resumo do período: quanto entrou, quanto saiu, qual o saldo atual e o que ainda está pendente.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-chart-fluxo',
    content: 'O Fluxo de Caixa Mensal te ajuda a comparar visualmente se o volume de despesas (em vermelho) está perigosamente perto das receitas (em verde).',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-chart-burnrate',
    content: 'A Eficiência Financeira é essencial! Ela mostra quantos % da sua receita você já gastou. Se passar de 85%, acende um sinal de alerta vermelho.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-chart-composicao',
    content: 'O gráfico de Composição mostra exatamente para onde seu dinheiro está indo, separando os maiores gastos por categoria.',
    skipBeacon: true,
    placement: 'left',
  },
  {
    target: '#tour-chart-uso-limite',
    content: 'A área de Uso de Cartões te avisa se algum limite estiver chegando perto do fim (em vermelho) para evitar surpresas.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-chart-familiar',
    content: 'O gráfico de Participação Familiar mostra a divisão exata de quem está contribuindo com os maiores gastos do mês.',
    skipBeacon: true,
    placement: 'left',
  },
  {
    target: '#tour-chart-analise',
    content: 'E por fim, a Análise Consolidada exibe as faturas pendentes de todos os seus cartões de crédito em um só lugar.',
    skipBeacon: true,
    placement: 'top',
  },
];

const RECEITAS_TOUR_STEPS: Step[] = [
  {
    target: '#tour-receitas-barra',
    content: 'Use esta busca inteligente para localizar rapidamente qualquer ganho anterior, buscando por descrição.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-receitas-nova',
    content: 'Este é o botão mais importante desta tela. Clique aqui sempre que quiser lançar uma nova entrada financeira no seu mês.',
    skipBeacon: true,
    placement: 'left',
  },
  {
    target: '#quick-add-btn',
    content: 'Este atalho flutuante te acompanha pelo sistema todo! Clique nele para abrir o menu rápido e registrar na hora se "Tive um Gasto", "Recebi Dinheiro" ou fazer novos "Investimentos". Experimente clicar!',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-receitas-tabela',
    content: 'Todo o seu histórico do período filtrado fica consolidado nesta tabela. Se não houver nada lançado, o quadro te avisará amigavelmente!',
    skipBeacon: true,
    placement: 'top',
  },
];
const DESPESAS_TOUR_STEPS: Step[] = [
  {
    target: '#tour-despesas-busca',
    content: 'Precisa encontrar um gasto antigo? Digite o nome do mercado, posto ou lanchonete aqui para filtrar instantaneamente.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-despesa-ia',
    content: 'A mágica acontece aqui! Você pode enviar a foto de um recibo ou nota fiscal e a nossa IA preencherá a despesa automaticamente para você.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-despesa-pdf',
    content: 'Se você tem a fatura do seu cartão em PDF, clique aqui para extrair todos os gastos de uma só vez para dentro do sistema.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-despesa-pagar-fatura',
    content: 'Use este atalho para dar baixa no pagamento total de uma fatura de cartão de crédito no dia do vencimento.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-despesa-nova',
    content: 'Para lançar um gasto comum (dinheiro, pix ou débito), é só clicar aqui e preencher os dados manuais.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-despesas-table',
    content: 'Todo o seu histórico de saídas fica organizado aqui. Você pode editar ou excluir lançamentos se precisar corrigir algo.',
    skipBeacon: true,
    placement: 'top',
  },
];
const INVESTIMENTOS_TOUR_STEPS: Step[] = [
  {
    target: '#tour-investimentos-tabs',
    content: 'O módulo de patrimônio é dividido em 5 visões especialistas. Vamos passar rapidamente por cada uma delas.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tab-aportes-trigger',
    content: 'Na aba Aportes, você registra toda compra de novos ativos, seja Renda Fixa ou Variável. É aqui que você informa quanto pagou.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tab-carteira-trigger',
    content: 'A Carteira é o seu consolidado! Aqui você enxerga a soma dos seus aportes com o preço em tempo real dos ativos na bolsa para saber o seu Lucro/Prejuízo exato.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tab-eventos-trigger',
    content: 'Em Rendimentos, você controla a entrada de dinheiro passivo: os dividendos e juros que a sua carteira gerou no mês.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tab-vendas-trigger',
    content: 'Quando você resgata ou vende um ativo, usa a aba de Vendas. O sistema automaticamente debita o ativo da sua custódia e lança o dinheiro nas suas Receitas.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tab-evolucao-trigger',
    content: 'Por fim, a Evolução! Um painel cheio de gráficos e indicadores mostrando se a sua máquina de fazer dinheiro está de fato crescendo ao longo dos anos.',
    skipBeacon: true,
    placement: 'bottom',
  },
];
const CARTOES_TOUR_STEPS: Step[] = [
  {
    target: '#tour-cartoes-grid',
    content: 'Seus cartões de crédito ficam organizados aqui. Cada cartão monitora automaticamente as faturas, seu limite total e a data de fechamento.',
    skipBeacon: true,
    placement: 'right',
  },
  {
    target: '#tour-cartoes-mesa',
    content: 'A Mesa de Operações é o cérebro da tela! Ela consolida o limite de todos os seus cartões e te avisa se há algum plástico próximo de estourar.',
    skipBeacon: true,
    placement: 'left',
  },
  {
    target: '#tour-cartoes-pagar',
    content: 'Chegou o dia do vencimento? Clique aqui para dar baixa imediata na fatura, liberando o limite e marcando a conta como paga.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-cartoes-novo-lateral',
    content: 'Se precisar cadastrar um plástico novo para sua família, basta clicar aqui.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-cartoes-despesas',
    content: 'E como todas as faturas são montadas a partir de compras, este atalho te leva direto para a tela de Despesas para você auditar o que gastou.',
    skipBeacon: true,
    placement: 'bottom',
  },
];
const SETTINGS_TOUR_STEPS: Step[] = [
  {
    target: '#tour-config-tabs',
    content: 'Bem-vindo aos Ajustes! A sala de máquinas do seu sistema. Os recursos estão divididos nestas abas superiores, vou te apresentar todas elas.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tab-config-Profile',
    content: 'Na aba Perfil você altera seus dados pessoais, como Nome e Profissão.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-profile-photo',
    content: 'Clique na sua foto para escolher uma nova imagem de perfil do seu celular ou computador, e até para acionar a opção darkmode na foto!',
    skipBeacon: true,
    placement: 'right',
  },
  {
    target: '#tour-config-profile-form',
    content: 'Aqui você pode atualizar sua cidade, estado, telefone e qualquer outro dado cadastral.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-config-profile-save',
    content: 'Sempre que alterar alguma coisa no perfil, não esqueça de clicar em Salvar!',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tab-config-Financial',
    content: 'A aba Financeiro é onde moram as configurações vitais do seu bolso.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-panorama',
    content: 'No Panorama Implantado você define suas Metas de Economia (Patrimônio e Aporte Mensal) e também conecta sua Inteligência Artificial.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-caixinhas',
    content: 'Mais abaixo, você tem as Caixinhas! Crie caixinhas com objetivos específicos (como Viagens ou Reserva de Emergência) para organizar onde seu dinheiro investido está alocado.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tab-config-Categorias',
    content: 'A aba Categorias permite criar e personalizar todas as categorias e subcategorias.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-categorias-nova',
    content: 'No formulário de Nova Categoria, você pode criar opções de Receita ou Despesa, personalizando ícones e cores para deixar o sistema com a sua cara.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-categorias-tabela',
    content: 'Logo abaixo fica a sua Tabela de Categorias. Nela você pode inativar ou excluir categorias que não usa mais para limpar os filtros do sistema.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-config-categorias-orcamentos-btn',
    content: 'Orçamentos e Limites: Clique aqui para definir limites de gastos nesta categoria. Você pode criar orçamentos individuais só para você, ou orçamentos familiares compartilhados com todos!',
    skipBeacon: true,
    placement: 'left',
  },
  {
    target: '#tab-config-Accounts',
    content: 'A aba Contas serve para cadastrar onde seu dinheiro de fato fica guardado.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-accounts',
    content: 'Adicione todos os seus Bancos e Carteiras. Você também pode importar extratos OFX direto do seu banco para acelerar os lançamentos manuais!',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tab-config-Family',
    content: 'A aba Família é o coração do modo multiusuário.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-cloud',
    content: 'Na Integração de Cadernos na Nuvem, você convida cônjuges ou filhos por e-mail e define o que eles podem ver no seu financeiro.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tab-config-Cards',
    content: 'A aba de Cartões de Crédito unifica a gestão dos seus cartões.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-cards',
    content: 'Cadastre os cartões, ajuste as datas de fechamento e vencimento, e defina as cores deles. Tudo que você lançar no crédito será atrelado a eles.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tab-config-Notifications',
    content: 'Na aba Notificações, você controla os alertas automáticos.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-notifications',
    content: 'Ative os Alertas de Vencimento (para não atrasar contas) e o Resumo Semanal para acompanhar seu progresso sem abrir o app.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tab-config-Security',
    content: 'Por fim, a aba Segurança. Aqui você domina os dados que gerou no aplicativo.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-backup',
    content: 'Sua segurança é primordial. Utilize o Exportar e Backup para baixar uma cópia absoluta de todos os seus dados em PDF, Excel ou JSON.',
    skipBeacon: true,
    placement: 'bottom',
  },
  {
    target: '#tour-config-tutorials',
    content: 'Logo abaixo estão os mini-tutoriais. Caso feche alguma explicação, ative-a aqui e clique em "Abrir Tour" para reviver as explicações a qualquer momento.',
    skipBeacon: true,
    placement: 'top',
  },
  {
    target: '#tour-config-danger',
    content: 'E no final da página, a Zona de Perigo. Excluir a conta apagará permanentemente todo o seu histórico financeiro. Use com cautela!',
    skipBeacon: true,
    placement: 'top',
  },
];

export const TUTORIAL_CONFIGS: Record<FinanceTutorialKey, TutorialConfig> = {
  dashboard: {
    route: '/dashboard',
    settingField: 'showDashboardTutorial',
    steps: DASHBOARD_TOUR_STEPS,
    modal: {
      eyebrow: 'Visão Geral',
      title: 'Domine a capa operacional.',
      description: 'O Início reúne todos os atalhos importantes e uma visão panorâmica das suas finanças do mês.',
      highlights: [
        { icon: 'fa-bolt', title: 'Atalhos de Ação', text: 'Você lança ganhos e gastos em um só clique.' },
        { icon: 'fa-wand-magic-sparkles', title: 'Inteligência', text: 'Resumos automáticos que chamam atenção para o que importa.' },
      ],
      checklistTitle: 'Neste guia, você verá:',
      checklistDescription: 'Uma volta completa pelas ferramentas da tela principal:',
      checklistItems: [
        'Como usar os blocos de ação para pular para outras telas.',
        'Onde ler os insights rápidos da Inteligência Artificial.',
        'Como analisar os gráficos sem perder tempo.',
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
      title: 'Gerencie suas entradas.',
      description: 'Descubra como organizar e buscar suas receitas.',
      highlights: [],
      checklistTitle: 'O que vamos ver',
      checklistDescription: 'Neste breve guia, você vai entender:',
      checklistItems: [],
      startLabel: 'Começar tour',
    },
  },
  despesas: {
    route: '/despesas',
    settingField: 'showDespesasTutorial',
    steps: DESPESAS_TOUR_STEPS,
    modal: {
      eyebrow: 'Despesas guiadas',
      title: 'Organize seus gastos.',
      description: 'Acompanhe as suas despesas em um único local.',
      highlights: [],
      checklistTitle: 'O que vamos ver',
      checklistDescription: 'Neste breve guia, você vai entender:',
      checklistItems: [],
      startLabel: 'Começar tour',
    },
  },
  investimentos: {
    route: '/investimentos',
    settingField: 'showInvestimentosTutorial',
    steps: INVESTIMENTOS_TOUR_STEPS,
    modal: {
      eyebrow: 'Investimentos guiados',
      title: 'Mesa de operações.',
      description: 'Acompanhe sua carteira, eventos e aportes financeiros.',
      highlights: [],
      checklistTitle: 'O que vamos ver',
      checklistDescription: 'Neste breve guia, você vai entender:',
      checklistItems: [],
      startLabel: 'Começar tour',
    },
  },
  cartoes: {
    route: '/cartoes',
    settingField: 'showCartoesTutorial',
    steps: CARTOES_TOUR_STEPS,
    modal: {
      eyebrow: 'Cartões guiados',
      title: 'Visualize seus limites.',
      description: 'Acompanhe faturas, limites e operação de crédito com detalhes visuais.',
      highlights: [],
      checklistTitle: 'O que vamos ver',
      checklistDescription: 'Neste breve guia, você vai entender:',
      checklistItems: [],
      startLabel: 'Começar tour',
    },
  },
  configuracoes: {
    route: '/configuracoes',
    settingField: 'showSettingsTutorial',
    steps: SETTINGS_TOUR_STEPS,
    modal: {
      eyebrow: 'Ajustes guiados',
      title: 'Centralize seu perfil.',
      description: 'Controle de tutoriais, regras operacionais e proteção de dados.',
      highlights: [],
      checklistTitle: 'O que vamos ver',
      checklistDescription: 'Neste breve guia, você vai entender:',
      checklistItems: [],
      startLabel: 'Começar tour',
    },
  },
};

export const getTutorialKeyFromPath = (pathname: string): FinanceTutorialKey | null => {
  if (pathname.includes('/receitas')) return 'receitas';
  if (pathname.includes('/despesas')) return 'despesas';
  if (pathname.includes('/investimentos')) return 'investimentos';
  if (pathname.includes('/cartoes')) return 'cartoes';
  if (pathname.includes('/configuracoes') || pathname.includes('/admin')) return 'configuracoes';
  if (pathname.includes('/dashboard')) return 'dashboard';
  return null;
};

export const getInitialTutorialSeenState = (): TutorialSeenState => ({
  dashboard: localStorage.getItem(TUTORIAL_STORAGE_KEYS.dashboard) === 'true',
  receitas: localStorage.getItem(TUTORIAL_STORAGE_KEYS.receitas) === 'true',
  despesas: localStorage.getItem(TUTORIAL_STORAGE_KEYS.despesas) === 'true',
  investimentos: localStorage.getItem(TUTORIAL_STORAGE_KEYS.investimentos) === 'true',
  cartoes: localStorage.getItem(TUTORIAL_STORAGE_KEYS.cartoes) === 'true',
  configuracoes: localStorage.getItem(TUTORIAL_STORAGE_KEYS.configuracoes) === 'true',
});
