/**
 * investimentos.ts
 * Versão Completa e Corrigida
 * - Formatação inteligente de quantidades (remove zeros extras: 1.0000 -> 1)
 * - Tabela de Vendas (Histórico de Saídas) funcional
 * - Proteção contra erros de elementos nulos
 * - Compatível com ui.ts original
 */

import firestoreAPI from './firestore';
import { ui } from './ui';
import { Investimento, EventoInvestimento } from '../types';
import { auth, db } from './init-firebase';
import { doc, getDoc } from 'firebase/firestore';

// Interfaces Locais
interface CarteiraItem {
  qtd: number;
  custoTotal: number;
  dividendos: number;
  precoAtual: number;
  tipo: string;
}

// Declaração Global para TypeScript
declare global {
  interface Window {
    switchTab: (tabId: string, element: HTMLElement) => void;
    Chart: any;
    firestoreAPI: any; // Necessário para os botões de excluir no HTML
  }
}

// Estado Global
let rawInvestimentos: Investimento[] = [];
let rawEventos: EventoInvestimento[] = [];
let userGoals = { patrimonio: 100000, aporte: 2000 };

// Instâncias dos Gráficos
let chartCusto: any = null;
let chartDiv: any = null;
let chartSetores: any = null;
let chartRent: any = null;

// Listeners do Firestore
let unsubInvestimentos: () => void;
let unsubEventos: () => void;

// Filtros
const filters = { mes: 'todos', ano: 'todos', uid: 'todos' };

// Helper para atualizar texto na UI com segurança
const updateText = (id: string, text: string) => {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
};

// --- HELPER DE FORMATAÇÃO DE QUANTIDADE ---
// Remove zeros desnecessários (1.0000 -> 1) mas mantém precisão se necessário (0.005)
const formatQtd = (val: number | undefined): string => {
  if (val === undefined || val === null) return '-';
  return val.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 8,
  });
};

// --- Inicialização ---

export async function initInvestimentos() {
  console.log('Investimentos: Inicializando...');

  // Expor API para o HTML (para os botões de delete funcionarem)
  (window as any).firestoreAPI = firestoreAPI;

  await carregarMetasUsuario();
  exposeGlobals();

  // Popula selects iniciais
  await popularFiltroFamilia();
  await popularSelectFamiliaModal(); // Para o modal de Aporte
  await popularSelectFamiliaVenda(); // Para o modal de Venda

  popularFiltroAno();

  setupListeners(); // Filtros
  setupFormListeners(); // Forms de Cadastro
  setupModalListeners(); // Abertura/Fechamento de Modais

  // Abre aba inicial (Aportes)
  const defaultTab = document.querySelector(
    '.btn-tab[data-target="aportes"]'
  ) as HTMLElement;

  if (defaultTab) {
    // Pequeno delay para garantir que o DOM renderizou
    setTimeout(() => {
      if (window.switchTab) window.switchTab('aportes', defaultTab);
    }, 100);
  }

  // Inicia escuta do Firestore
  updateDataListeners();
}

async function carregarMetasUsuario() {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      const d = snap.data();
      userGoals.patrimonio = Number(d.metaPatrimonio) || 100000;
      userGoals.aporte = Number(d.metaAporteMensal) || 2000;
    }
  } catch (e) {
    console.error('Erro ao carregar metas:', e);
  }
}

function exposeGlobals() {
  window.switchTab = (tabId: string, element: HTMLElement) => {
    const sections = document.querySelectorAll('.tab-content');
    const tabs = document.querySelectorAll('.btn-tab');

    // Esconde todas as seções
    sections.forEach((s) => {
      (s as HTMLElement).style.display = 'none';
      s.classList.add('hidden');
    });

    // Reseta estilo dos botões
    tabs.forEach((t) => {
      t.classList.remove('active', 'bg-blue-600', 'text-white');
      t.classList.add('bg-slate-100', 'text-slate-500');
    });

    // Mostra a seção alvo
    const target = document.getElementById('tab-' + tabId);
    if (target) {
      target.style.display = 'block';
      target.classList.remove('hidden');

      // Ativa o botão clicado
      element?.classList.add('active', 'bg-blue-600', 'text-white');
      element?.classList.remove('bg-slate-100', 'text-slate-500');

      // Se for a aba de evolução, renderiza os gráficos
      if (tabId === 'evolucao') {
        setTimeout(renderAllCharts, 200);
      }
    }
  };
}

// --- Lógica de Modais ---

function setupModalListeners() {
  // Função helper para abrir modal
  const bindOpen = (btnId: string, modalId: string) => {
    const btn = document.getElementById(btnId);
    const modal = document.getElementById(modalId);
    if (btn && modal) {
      btn.addEventListener('click', () => {
        modal.classList.add('open');
      });
    }
  };

  bindOpen('btn-novo-aporte', 'modal-novo-aporte');
  bindOpen('btn-novo-evento', 'modal-novo-evento');
  bindOpen('btn-nova-venda', 'modal-nova-venda');

  // Fechar botões X
  document.querySelectorAll('.btn-fechar-modal').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const targetId = (e.currentTarget as HTMLElement).dataset.modalId;
      if (targetId) document.getElementById(targetId)?.classList.remove('open');
    });
  });

  // Fechar ao clicar fora (Overlay)
  document.querySelectorAll('.modal-overlay').forEach((overlay) => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('open');
      }
    });
  });
}

function fecharModal(id: string) {
  document.getElementById(id)?.classList.remove('open');
}

// --- Dados ---

async function updateDataListeners() {
  // Limpa listeners antigos para não duplicar
  if (unsubInvestimentos) unsubInvestimentos();
  if (unsubEventos) unsubEventos();

  let uidAlvo: string | string[] = filters.uid;

  try {
    if (filters.uid === 'todos') {
      const membros = await firestoreAPI.getConnectedMembersDetails();
      uidAlvo = membros.map((m: any) => m.uid);
    }

    // Escuta Investimentos
    unsubInvestimentos = firestoreAPI.listenInvestimentos(
      (dados: Investimento[]) => {
        rawInvestimentos = dados;
        renderAllViews();
        atualizarCotacoes();
        popularSelectAtivos();
      },
      uidAlvo
    );

    // Escuta Eventos
    unsubEventos = firestoreAPI.listenEventosInvestimento(
      (dados: EventoInvestimento[]) => {
        rawEventos = dados;
        renderAllViews();
        popularSelectAtivos();
      },
      uidAlvo
    );
  } catch (err) {
    console.error('Erro ao configurar listeners de dados:', err);
  }
}

// --- Renderização ---

function renderAllViews() {
  const invFiltrados = filtrarPorData(rawInvestimentos);
  const evtFiltrados = filtrarPorData(rawEventos);
  const carteira = calcularCarteira(rawInvestimentos, rawEventos);

  renderDashboardAportes(invFiltrados, evtFiltrados);
  renderDashboardCarteira(carteira);
  renderDashboardRendimentos(carteira, rawEventos);
  renderDashboardVendas(evtFiltrados);

  renderTableInvestimentos(invFiltrados);
  renderTableCarteira(carteira);
  renderTableEventos(evtFiltrados);
  renderTableVendas(evtFiltrados); // Renderiza tabela de Vendas

  renderRankingProventos();

  // Se a aba Evolução estiver visível, atualiza os gráficos
  const tabEvolucao = document.getElementById('tab-evolucao');
  if (
    tabEvolucao &&
    !tabEvolucao.classList.contains('hidden') &&
    tabEvolucao.style.display !== 'none'
  ) {
    renderAllCharts();
  }
}

// --- Lógica de Salvamento (CRUD) ---

function setupFormListeners() {
  document
    .getElementById('form-novo-aporte')
    ?.addEventListener('submit', salvarNovoAporte);
  document
    .getElementById('form-novo-evento')
    ?.addEventListener('submit', salvarNovoEvento);
  document
    .getElementById('form-nova-venda')
    ?.addEventListener('submit', salvarNovaVenda);

  // Preenchimento automático do Tipo na Venda
  const selectVendaTicker = document.getElementById(
    'venda-ticker'
  ) as HTMLSelectElement;

  if (selectVendaTicker) {
    selectVendaTicker.addEventListener('change', () => {
      const ticker = selectVendaTicker.value;
      const inputTipo = document.getElementById(
        'venda-tipo'
      ) as HTMLInputElement;
      if (inputTipo) {
        if (ticker) {
          const carteira = calcularCarteira(rawInvestimentos, rawEventos);
          if (carteira[ticker]) {
            inputTipo.value = carteira[ticker].tipo;
          }
        } else {
          inputTipo.value = '';
        }
      }
    });
  }
}

async function salvarNovoAporte(e: Event) {
  e.preventDefault();

  // Elementos
  const elTicker = document.getElementById('aporte-ticker') as HTMLInputElement;
  const elData = document.getElementById('aporte-data') as HTMLInputElement;
  const elTipo = document.getElementById('aporte-tipo') as HTMLSelectElement;
  const elQtd = document.getElementById('aporte-qtd') as HTMLInputElement;
  const elPreco = document.getElementById('aporte-preco') as HTMLInputElement;
  const elUser = document.getElementById(
    'aporte-responsavel'
  ) as HTMLSelectElement;

  // Verificação de Segurança
  if (!elTicker || !elData || !elTipo || !elQtd || !elPreco) {
    ui.notify('Erro interno: Campos do formulário não encontrados.', 'error');
    return;
  }

  const ticker = elTicker.value.toUpperCase();
  const data = elData.value;
  const tipo = elTipo.value;
  const qtd = parseFloat(elQtd.value);
  const preco = parseFloat(elPreco.value);
  const userId = elUser ? elUser.value : auth.currentUser?.uid;

  if (!ticker || !data || isNaN(qtd) || isNaN(preco)) {
    ui.notify('Preencha todos os campos corretamente.', 'error');
    return;
  }

  try {
    await firestoreAPI.addInvestimento({
      ticker,
      data,
      tipo,
      quantidade: qtd,
      valorUnitario: preco,
      valorTotal: qtd * preco,
      userId: userId || auth.currentUser?.uid,
    });

    (e.target as HTMLFormElement).reset();
    fecharModal('modal-novo-aporte');
    ui.notify('Aporte salvo com sucesso!', 'success');
  } catch (err) {
    console.error(err);
    ui.notify('Erro ao salvar aporte.', 'error');
  }
}

async function salvarNovoEvento(e: Event) {
  e.preventDefault();

  const elTicker = document.getElementById(
    'evento-ticker'
  ) as HTMLSelectElement;
  const elData = document.getElementById('evento-data') as HTMLInputElement;
  const elTipo = document.getElementById('evento-tipo') as HTMLSelectElement;
  const elValor = document.getElementById('evento-valor') as HTMLInputElement;

  if (!elTicker || !elData || !elTipo || !elValor) {
    ui.notify('Erro interno: Campos não encontrados.', 'error');
    return;
  }

  const ticker = elTicker.value;
  const data = elData.value;
  const tipo = elTipo.value;
  const valor = parseFloat(elValor.value);

  if (!ticker) {
    ui.notify('Selecione um ativo.', 'error');
    return;
  }
  if (isNaN(valor)) {
    ui.notify('Valor inválido.', 'error');
    return;
  }

  try {
    await firestoreAPI.addEventoInvestimento({
      ticker,
      data,
      tipo,
      valor,
      impostoRetido: 0,
    });
    (e.target as HTMLFormElement).reset();
    fecharModal('modal-novo-evento');
    ui.notify('Rendimento registrado!', 'success');
  } catch (err) {
    console.error(err);
    ui.notify('Erro ao salvar rendimento.', 'error');
  }
}

async function salvarNovaVenda(e: Event) {
  e.preventDefault();

  const elTicker = document.getElementById('venda-ticker') as HTMLSelectElement;
  const elData = document.getElementById('venda-data') as HTMLInputElement;
  const elQtd = document.getElementById('venda-qtd') as HTMLInputElement;
  const elTotal = document.getElementById('venda-total') as HTMLInputElement;
  const elResp = document.getElementById(
    'venda-responsavel'
  ) as HTMLSelectElement;

  if (!elTicker || !elData || !elQtd || !elTotal) {
    ui.notify(
      'Erro interno no formulário de venda. Verifique se recarregou a página.',
      'error'
    );
    return;
  }

  const ticker = elTicker.value;
  const data = elData.value;
  const qtd = parseFloat(elQtd.value);
  const total = parseFloat(elTotal.value);
  const userId = elResp ? elResp.value : auth.currentUser?.uid;

  if (!ticker) {
    ui.notify('Selecione um ativo.', 'error');
    return;
  }

  try {
    // 1. Salva o Evento de Venda (Baixa no Investimento)
    await firestoreAPI.addEventoInvestimento({
      ticker,
      data,
      tipo: 'venda',
      quantidade: qtd,
      valor: total,
    });

    // 2. Salva automaticamente em Receitas (Entrada de Caixa)
    await firestoreAPI.addReceita({
      descricao: `Venda ${ticker}`,
      valor: total,
      data: data,
      categoria: 'investimentos',
      userId: userId || auth.currentUser?.uid,
    });

    (e.target as HTMLFormElement).reset();
    fecharModal('modal-nova-venda');
    ui.notify('Venda registrada e receita lançada!', 'success');
  } catch (err) {
    console.error(err);
    ui.notify('Erro ao salvar venda.', 'error');
  }
}

// --- Funções Auxiliares de População ---

function popularSelectAtivos() {
  const carteira = calcularCarteira(rawInvestimentos, rawEventos);
  const ativosDisponiveis = Object.keys(carteira).filter(
    (ticker) => carteira[ticker].qtd > 0.000001
  );

  const optionsHtml =
    '<option value="">Selecione...</option>' +
    ativosDisponiveis.map((t) => `<option value="${t}">${t}</option>`).join('');

  const selectVenda = document.getElementById(
    'venda-ticker'
  ) as HTMLSelectElement;
  const selectRend = document.getElementById(
    'evento-ticker'
  ) as HTMLSelectElement;

  if (selectVenda) selectVenda.innerHTML = optionsHtml;
  if (selectRend) selectRend.innerHTML = optionsHtml;
}

async function popularSelectFamiliaModal() {
  const sel = document.getElementById(
    'aporte-responsavel'
  ) as HTMLSelectElement;
  if (!sel) return;

  const user = auth.currentUser;
  if (!user) return;

  const membros = await firestoreAPI.getConnectedMembersDetails();

  sel.innerHTML = membros
    .map(
      (m: any) =>
        `<option value="${m.uid}" ${m.uid === user.uid ? 'selected' : ''}>${m.name || m.email || 'Eu'}</option>`
    )
    .join('');
}

async function popularSelectFamiliaVenda() {
  const sel = document.getElementById('venda-responsavel') as HTMLSelectElement;
  if (!sel) return;

  const user = auth.currentUser;
  if (!user) return;

  const membros = await firestoreAPI.getConnectedMembersDetails();

  sel.innerHTML = membros
    .map(
      (m: any) =>
        `<option value="${m.uid}" ${m.uid === user.uid ? 'selected' : ''}>${m.name || m.email || 'Eu'}</option>`
    )
    .join('');
}

async function popularFiltroFamilia() {
  const sel = document.getElementById('filtro-familia') as HTMLSelectElement;
  if (!sel) return;
  const membros = await firestoreAPI.getConnectedMembersDetails();
  sel.innerHTML =
    '<option value="todos">Família</option>' +
    membros
      .map((m: any) => `<option value="${m.uid}">${m.name || m.email}</option>`)
      .join('');
}

function popularFiltroAno() {
  const sel = document.getElementById('filtro-ano') as HTMLSelectElement;
  if (!sel) return;
  const ano = new Date().getFullYear();
  sel.innerHTML =
    '<option value="todos">Todos os anos</option>' +
    [0, 1, 2, 3, 4, 5]
      .map((i) => `<option value="${ano - i}">${ano - i}</option>`)
      .join('');
}

// --- Lógica de Gráficos (Mantida) ---

function renderAllCharts() {
  const carteira = calcularCarteira(rawInvestimentos, rawEventos);
  renderChartEvolucao();
  renderChartDividendos();
  renderChartSetores(carteira);
  renderChartRentabilidade();
}

function renderChartSetores(carteira: Record<string, CarteiraItem>) {
  const ctx = document.getElementById('chartSetores') as HTMLCanvasElement;
  if (!ctx || !window.Chart) return;

  const mapSetores: Record<string, string> = {
    ITUB4: 'Financeiro',
    BBAS3: 'Financeiro',
    BBDC4: 'Financeiro',
    SANB11: 'Financeiro',
    VALE3: 'Materiais Básicos',
    CSNA3: 'Materiais Básicos',
    GGBR4: 'Materiais Básicos',
    PETR4: 'Energia/Petróleo',
    PRIO3: 'Energia/Petróleo',
    EGIE3: 'Utilidade Pública',
    TAEE11: 'Utilidade Pública',
    TRPL4: 'Utilidade Pública',
    WEGE3: 'Bens Industriais',
    HGLG11: 'FII Logístico',
    KNRI11: 'FII Híbrido',
    MXRF11: 'FII Papel',
    HCTR11: 'FII Papel',
    IVVB11: 'Exterior',
    BOVA11: 'Índice Bovespa',
  };

  const agrupado: Record<string, number> = {};
  Object.entries(carteira).forEach(([ticker, item]) => {
    if (item.qtd <= 0.0001) return;
    const setor = mapSetores[ticker] || item.tipo || 'Outros';
    let valor =
      item.tipo === 'Renda Fixa'
        ? item.custoTotal
        : item.precoAtual && item.precoAtual > 0
          ? item.precoAtual * item.qtd
          : item.custoTotal;
    agrupado[setor] = (agrupado[setor] || 0) + valor;
  });

  if (chartSetores) chartSetores.destroy();
  if (Object.keys(agrupado).length === 0) return;

  chartSetores = new window.Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(agrupado),
      datasets: [
        {
          data: Object.values(agrupado),
          backgroundColor: [
            '#2563eb',
            '#10b981',
            '#f59e0b',
            '#ef4444',
            '#8b5cf6',
            '#06b6d4',
            '#6366f1',
            '#ec4899',
          ],
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 10, font: { size: 10 } },
        },
      },
    },
  });
}

function renderChartEvolucao() {
  const ctx = document.getElementById(
    'chartEvolucaoCusto'
  ) as HTMLCanvasElement;
  if (!ctx || !window.Chart) return;

  const mesesMap: Record<string, { aporte: number }> = {};
  rawInvestimentos.forEach((inv) => {
    const mes = inv.data.substring(0, 7);
    if (!mesesMap[mes]) mesesMap[mes] = { aporte: 0 };
    mesesMap[mes].aporte += inv.valorTotal;
  });

  const labels = Object.keys(mesesMap).sort();
  let accAporte = 0;
  const dataAporte = labels.map((m) => {
    accAporte += mesesMap[m].aporte;
    return accAporte;
  });

  if (chartCusto) chartCusto.destroy();
  chartCusto = new window.Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Total Aportado',
          data: dataAporte,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.1)',
          fill: true,
          tension: 0.3,
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });
}

function renderChartDividendos() {
  const ctx = document.getElementById(
    'chartEvolucaoDividendos'
  ) as HTMLCanvasElement;
  if (!ctx || !window.Chart) return;

  const divMap: Record<string, number> = {};
  rawEventos.forEach((evt) => {
    if (['dividendos', 'jcp', 'rendimento'].includes(evt.tipo)) {
      const mes = evt.data.substring(0, 7);
      divMap[mes] = (divMap[mes] || 0) + (evt.valor - (evt.impostoRetido || 0));
    }
  });

  const labels = Object.keys(divMap).sort();
  const data = labels.map((l) => divMap[l]);

  if (chartDiv) chartDiv.destroy();
  chartDiv = new window.Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Proventos',
          data,
          backgroundColor: '#10b981',
          borderRadius: 4,
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });
}

function renderChartRentabilidade() {
  const ctx = document.getElementById(
    'chartRentabilidade'
  ) as HTMLCanvasElement;
  if (!ctx || !window.Chart) return;

  // Dados fictícios para demonstração, pois precisaria de histórico diário de cotações
  if (chartRent) chartRent.destroy();
  chartRent = new window.Chart(ctx, {
    type: 'line',
    data: {
      labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun'],
      datasets: [
        {
          label: 'Rentabilidade Carteira (%)',
          data: [0, 1.2, 0.8, 2.5, 3.1, 4.2],
          borderColor: '#8b5cf6',
          tension: 0.4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { ticks: { callback: (v: any) => v + '%' } } },
    },
  });
}

// --- Funções de Dashboard (Textos) ---

function renderDashboardAportes(
  investimentos: Investimento[],
  eventos: EventoInvestimento[]
) {
  const total = investimentos.reduce((acc, c) => acc + c.valorTotal, 0);
  const rends = eventos.reduce(
    (acc, c) =>
      ['dividendos', 'jcp', 'rendimento'].includes(c.tipo)
        ? acc + (c.valor - (c.impostoRetido || 0))
        : acc,
    0
  );
  const percAporte =
    userGoals.aporte > 0 ? Math.min((total / userGoals.aporte) * 100, 100) : 0;

  updateText('total-investido-card', ui.formatCurrency(total));
  updateText('rendimento-mensal-card', ui.formatCurrency(rends));
  updateText('meta-alcancada-card', `${percAporte.toFixed(1)}%`);
}

function renderDashboardCarteira(carteira: Record<string, CarteiraItem>) {
  let patrimonioTotal = 0;
  let custoTotal = 0;
  const classes: Record<string, number> = {};

  Object.values(carteira).forEach((item) => {
    if (item.qtd <= 0.0001) return;
    const atual =
      item.tipo === 'Renda Fixa'
        ? item.custoTotal
        : (item.precoAtual || 0) * item.qtd;
    patrimonioTotal += atual;
    custoTotal += item.custoTotal;
    classes[item.tipo] = (classes[item.tipo] || 0) + 1;
  });

  const lucro = patrimonioTotal - custoTotal;
  const percMeta =
    userGoals.patrimonio > 0
      ? Math.min((patrimonioTotal / userGoals.patrimonio) * 100, 100)
      : 0;

  updateText('cart-patrimonio-total', ui.formatCurrency(patrimonioTotal));
  updateText('cart-total-aplicado', ui.formatCurrency(custoTotal));
  updateText(
    'cart-lucro-total',
    `P/L: ${ui.formatCurrency(lucro)} (${custoTotal > 0 ? ((lucro / custoTotal) * 100).toFixed(2) : 0}%)`
  );
  updateText('cart-meta-alcancada', `${percMeta.toFixed(1)}%`);

  const progresso = document.getElementById('cart-meta-progresso');
  if (progresso) progresso.style.width = `${percMeta}%`;

  const listaComp = document.getElementById('cart-composicao-lista');
  if (listaComp) {
    listaComp.innerHTML = Object.entries(classes)
      .map(
        ([nome, qtd]) =>
          `<span class="text-[9px] font-bold bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md border border-blue-100">${nome}: ${qtd}</span>`
      )
      .join('');
  }
}

function renderDashboardRendimentos(
  carteira: Record<string, CarteiraItem>,
  eventos: EventoInvestimento[]
) {
  const totalRecebido = eventos.reduce(
    (acc, c) =>
      ['dividendos', 'jcp', 'rendimento'].includes(c.tipo)
        ? acc + (c.valor - (c.impostoRetido || 0))
        : acc,
    0
  );
  const custoBase = Object.values(carteira).reduce(
    (acc, c) => acc + c.custoTotal,
    0
  );
  const yocGlobal = custoBase > 0 ? (totalRecebido / custoBase) * 100 : 0;

  updateText('rend-yoc-global', `${yocGlobal.toFixed(2)}%`);
  updateText('rend-media-mensal', ui.formatCurrency(totalRecebido / 12));
  updateText('rend-projecao-12m', ui.formatCurrency(totalRecebido));
}

function renderDashboardVendas(eventos: EventoInvestimento[]) {
  const vendas = eventos.filter(
    (e) => e.tipo === 'venda' || e.tipo === 'resgate'
  );
  const volumeMes = vendas.reduce((acc, c) => acc + c.valor, 0);
  const percIsencao = Math.min((volumeMes / 20000) * 100, 100);

  updateText('vendas-volume-mes', `${ui.formatCurrency(volumeMes)} / R$ 20k`);
  const barra = document.getElementById('vendas-progresso-isencao');
  if (barra) {
    barra.style.width = `${percIsencao}%`;
    barra.className =
      percIsencao > 80 ? 'bg-red-500 h-full' : 'bg-blue-500 h-full';
  }
}

// --- Funções Auxiliares (Carteira, Cotações, Tabelas, etc) ---

function calcularCarteira(
  investimentos: Investimento[],
  eventos: EventoInvestimento[]
) {
  const carteira: Record<string, CarteiraItem> = {};

  investimentos.forEach((inv) => {
    if (!carteira[inv.ticker])
      carteira[inv.ticker] = {
        qtd: 0,
        custoTotal: 0,
        dividendos: 0,
        precoAtual: 0,
        tipo: inv.tipo,
      };
    carteira[inv.ticker].qtd += inv.quantidade;
    carteira[inv.ticker].custoTotal += inv.valorTotal;
  });

  eventos.forEach((evt) => {
    const item = carteira[evt.ticker];
    if (!item) return;

    if (evt.tipo === 'venda' || evt.tipo === 'resgate') {
      const prop =
        evt.quantidade && item.qtd > 0 ? evt.quantidade / item.qtd : 0;
      item.custoTotal -= item.custoTotal * prop;
      item.qtd -= evt.quantidade || 0;
    } else if (['dividendos', 'jcp', 'rendimento'].includes(evt.tipo)) {
      item.dividendos += evt.valor - (evt.impostoRetido || 0);
    }
  });
  return carteira;
}

async function atualizarCotacoes() {
  const carteira = calcularCarteira(rawInvestimentos, rawEventos);
  const tickers = Object.keys(carteira).filter(
    (t) =>
      t.length >= 4 &&
      carteira[t].tipo !== 'Renda Fixa' &&
      carteira[t].qtd > 0.001
  );
  if (tickers.length === 0) return;

  try {
    const cache = await firestoreAPI.getPrecosCache(tickers);
    tickers.forEach((t) => {
      if (cache[t]) carteira[t].precoAtual = cache[t].preco;
    });

    renderDashboardCarteira(carteira);
    renderTableCarteira(carteira);

    const tabEvolucao = document.getElementById('tab-evolucao');
    if (tabEvolucao && !tabEvolucao.classList.contains('hidden')) {
      renderAllCharts();
    }
  } catch (e) {
    console.error('Erro ao atualizar cotações:', e);
  }
}

function renderTableInvestimentos(dados: Investimento[]) {
  const tbody = document.querySelector('#table-investimentos tbody');
  if (!tbody) return;

  tbody.innerHTML = dados
    .map(
      (item) =>
        `<tr class="hover:bg-slate-50 text-xs"><td class="px-4 py-3">${formatarData(item.data)}</td><td class="px-4 py-3 font-bold text-blue-600">${item.ticker}</td><td class="px-4 py-3 text-slate-500">${item.tipo}</td><td class="px-4 py-3 font-mono">${formatQtd(item.quantidade)}</td><td class="px-4 py-3">${ui.formatCurrency(item.valorUnitario)}</td><td class="px-4 py-3 font-bold text-slate-700">${ui.formatCurrency(item.valorTotal)}</td><td class="px-4 py-3 text-right"><button onclick="window.firestoreAPI.deleteInvestimento('${item.id}')" class="text-red-400 hover:text-red-600"><i class="fas fa-trash"></i></button></td></tr>`
    )
    .join('');
}

function renderTableCarteira(carteira: Record<string, CarteiraItem>) {
  const tbody = document.querySelector('#table-carteira tbody');
  if (!tbody) return;

  tbody.innerHTML = Object.entries(carteira)
    .filter(([_, item]) => item.qtd > 0.001)
    .map(([ticker, item]) => {
      const atual =
        item.tipo === 'Renda Fixa'
          ? item.custoTotal
          : (item.precoAtual || 0) * item.qtd;
      const lucro = atual - item.custoTotal;
      const cor = lucro >= 0 ? 'text-green-600' : 'text-red-600';
      return `<tr class="hover:bg-slate-50 text-xs"><td class="px-4 py-3 font-bold">${ticker}</td><td class="px-4 py-3 font-mono">${formatQtd(item.qtd)}</td><td class="px-4 py-3 text-slate-500">${ui.formatCurrency(item.custoTotal / item.qtd)}</td><td class="px-4 py-3 font-bold text-blue-600">${item.precoAtual ? ui.formatCurrency(item.precoAtual) : '...'}</td><td class="px-4 py-3 font-bold">${ui.formatCurrency(item.custoTotal)}</td><td class="px-4 py-3 text-green-600 font-bold">+${ui.formatCurrency(item.dividendos)}</td><td class="px-4 py-3 font-bold ${cor}">${ui.formatCurrency(lucro)}</td><td class="px-4 py-3 text-right ${cor}">${item.custoTotal > 0 ? ((lucro / item.custoTotal) * 100).toFixed(2) : 0}%</td></tr>`;
    })
    .join('');
}

function renderTableEventos(dados: EventoInvestimento[]) {
  const tbody = document.querySelector('#table-eventos tbody');
  if (!tbody) return;

  tbody.innerHTML = dados
    .filter((d) => ['dividendos', 'jcp', 'rendimento'].includes(d.tipo))
    .map(
      (item) =>
        `<tr class="hover:bg-slate-50 text-xs"><td class="px-4 py-3">${formatarData(item.data)}</td><td class="px-4 py-3 font-bold">${item.ticker}</td><td class="px-4 py-3 uppercase text-[9px] text-slate-500">${item.tipo}</td><td class="px-4 py-3 text-green-600 font-bold">${ui.formatCurrency(item.valor - (item.impostoRetido || 0))}</td><td class="px-4 py-3 text-right"><button onclick="window.firestoreAPI.deleteEventoInvestimento('${item.id}')" class="text-red-400 hover:text-red-600"><i class="fas fa-trash"></i></button></td></tr>`
    )
    .join('');
}

// --- RENDERIZAÇÃO: TABELA DE VENDAS ---
function renderTableVendas(dados: EventoInvestimento[]) {
  const tbody = document.querySelector('#table-vendas tbody');
  if (!tbody) return;

  // Filtra apenas eventos de venda
  const vendas = dados.filter(
    (d) => d.tipo === 'venda' || d.tipo === 'resgate'
  );

  if (vendas.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" class="p-4 text-center text-slate-400">Nenhuma venda registrada neste período.</td></tr>';
    return;
  }

  // Gera as linhas
  tbody.innerHTML = vendas
    .map(
      (item) => `
      <tr class="hover:bg-slate-50 text-xs">
          <td class="px-4 py-3">${formatarData(item.data)}</td>
          <td class="px-4 py-3 font-bold text-slate-700">${item.ticker}</td>
          <td class="px-4 py-3 uppercase text-[9px] text-slate-500">${item.tipo}</td>
          <td class="px-4 py-3 font-bold text-red-600">${ui.formatCurrency(item.valor)}</td>
          <td class="px-4 py-3 font-mono">${formatQtd(item.quantidade)}</td>
          <td class="px-4 py-3 text-right">
              <button onclick="window.firestoreAPI.deleteEventoInvestimento('${item.id}')" class="text-red-400 hover:text-red-600 transition-colors">
                  <i class="fas fa-trash"></i>
              </button>
          </td>
      </tr>
  `
    )
    .join('');
}

function renderRankingProventos() {
  const tbody = document.querySelector('#table-ranking-proventos tbody');
  if (!tbody) return;

  const carteira = calcularCarteira(rawInvestimentos, rawEventos);
  const ranking: Record<string, number> = {};

  rawEventos.forEach((evt) => {
    if (['dividendos', 'jcp', 'rendimento'].includes(evt.tipo)) {
      ranking[evt.ticker] =
        (ranking[evt.ticker] || 0) + (evt.valor - (evt.impostoRetido || 0));
    }
  });

  const sorted = Object.keys(ranking).sort((a, b) => ranking[b] - ranking[a]);

  tbody.innerHTML = sorted
    .map((nome) => {
      const item = carteira[nome];
      const qtd = item && item.qtd > 0.0001 ? formatQtd(item.qtd) : '-';
      const totalRecebido = ranking[nome];
      const yoc =
        item && item.custoTotal > 0
          ? ((totalRecebido / item.custoTotal) * 100).toFixed(2) + '%'
          : '-';
      return `<tr class="hover:bg-slate-50 text-[10px]"><td class="px-4 py-3 font-bold text-slate-700">${nome}</td><td class="px-4 py-3 font-mono">${qtd}</td><td class="px-4 py-3 text-green-600 font-bold">${ui.formatCurrency(totalRecebido)}</td><td class="px-4 py-3 text-blue-600 font-bold">${yoc}</td><td class="px-4 py-3 text-slate-400">📈 ${ui.formatCurrency(totalRecebido / 12)}/mês</td></tr>`;
    })
    .join('');
}

function setupListeners() {
  document.getElementById('filtro-mes')?.addEventListener('change', (e) => {
    filters.mes = (e.target as HTMLSelectElement).value;
    renderAllViews();
  });
  document.getElementById('filtro-ano')?.addEventListener('change', (e) => {
    filters.ano = (e.target as HTMLSelectElement).value;
    renderAllViews();
  });
  document.getElementById('filtro-familia')?.addEventListener('change', (e) => {
    filters.uid = (e.target as HTMLSelectElement).value;
    updateDataListeners();
  });
}

function filtrarPorData(lista: any[]) {
  return lista.filter((item) => {
    if (!item.data) return true;
    const d = new Date(item.data + 'T12:00:00');
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const y = d.getFullYear().toString();
    return (
      (filters.mes === 'todos' || filters.mes === m) &&
      (filters.ano === 'todos' || filters.ano === y)
    );
  });
}

function formatarData(s: string) {
  if (!s) return '-';
  const [a, m, d] = s.split('-');
  return `${d}/${m}/${a}`;
}
