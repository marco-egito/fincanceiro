/**
 * dashboard.ts
 * Controlador da Página Inicial (Modular v10 + TypeScript)
 * Versão completa: Correção de exibição de gastos, nomenclatura de familiares e alertas de limite.
 * Correção aplicada: Ajuste na query de despesas para incluir compras do mês anterior que caem na fatura atual.
 */

import { auth, db } from './init-firebase';
import {
  collection,
  query,
  where,
  getDocs,
  getDoc,
  doc,
} from 'firebase/firestore';
import { Despesa, UserProfile, Cartao } from '../types';

// Gerenciamento de instâncias dos gráficos
let chartFluxo: any = null;
let chartCategorias: any = null;
let chartBurnRate: any = null;
let chartFamiliar: any = null;
let chartCartoes: any = null;

// Cache para lógica de cartões
let cartoesCache: { [key: string]: Cartao } = {};
let nomesMembrosCache: { [key: string]: string } = {};

/**
 * Inicialização do Dashboard
 */
export async function initDashboard(): Promise<void> {
  console.log('📊 Dashboard: Inicializando...');

  // 1. Carregar Cartões e Membros para os filtros e cálculos
  await carregarInformacoesBase();

  // 2. Popular filtros de data
  popularFiltroAno();

  const filtroMes = document.getElementById('filtroMes') as HTMLSelectElement;
  const hoje = new Date();
  if (filtroMes && (!filtroMes.value || filtroMes.value === '')) {
    filtroMes.value = String(hoje.getMonth() + 1).padStart(2, '0');
  }

  // 3. Configurar Event Listeners
  const filtroAno = document.getElementById('filtroAno') as HTMLSelectElement;
  const filtroFamiliar = document.getElementById(
    'filtroFamiliar'
  ) as HTMLSelectElement;

  const registrarTroca = (el: HTMLElement | null) => {
    if (el) el.addEventListener('change', () => atualizarDadosDashboard());
  };

  registrarTroca(filtroMes);
  registrarTroca(filtroAno);
  registrarTroca(filtroFamiliar);

  // 4. Primeira carga
  await atualizarDadosDashboard();
}

/**
 * Carrega cartões e membros do grupo familiar para o cache
 */
async function carregarInformacoesBase(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  try {
    // Buscar membros da família para o seletor
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    const selectFamiliar = document.getElementById(
      'filtroFamiliar'
    ) as HTMLSelectElement;

    let optionsHtml = `<option value="${user.uid}">Meus Dados (Pessoal)</option>`;
    nomesMembrosCache[user.uid] = 'Eu';
    let idsNucleo = [user.uid];

    if (userDoc.exists()) {
      const data = userDoc.data() as UserProfile;
      const membrosIds = data.connectedMembers || [user.uid];
      idsNucleo = membrosIds;

      if (membrosIds.length > 1) {
        const outrosIds = membrosIds.filter((id) => id !== user.uid);
        for (const id of outrosIds) {
          const d = await getDoc(doc(db, 'users', id));
          if (d.exists()) {
            const m = d.data() as UserProfile;
            const nome = m.name || m.displayName || 'Membro';
            nomesMembrosCache[id] = nome;
            optionsHtml += `<option value="${id}">${nome}</option>`;
          }
        }
        optionsHtml += `<option value="todos">🏠 Núcleo Familiar (Todos)</option>`;
        if (selectFamiliar) {
          selectFamiliar.dataset.allIds = JSON.stringify(membrosIds);
        }
      }
    }
    if (selectFamiliar) {
      selectFamiliar.innerHTML = optionsHtml;
      if (Object.keys(nomesMembrosCache).length > 1)
        selectFamiliar.value = 'todos';
    }

    // Carregar Cartões de todos os membros do núcleo para o cache
    cartoesCache = {};
    const qCartoes = query(
      collection(db, 'cartoes'),
      where('userId', 'in', idsNucleo)
    );
    const snapCartoes = await getDocs(qCartoes);
    snapCartoes.forEach((d) => {
      const data = d.data() as Cartao;
      const nomeDono = nomesMembrosCache[data.userId] || 'Familiar';

      // Aplicando a regra: Nome do Cartão - Nome do Familiar
      const nomeFormatado = `${data.nome} - ${nomeDono}`;

      cartoesCache[d.id] = {
        ...data,
        id: d.id,
        nome: nomeFormatado,
      } as Cartao;
    });
  } catch (error) {
    console.error('Erro ao carregar base do dashboard:', error);
  }
}

function popularFiltroAno(): void {
  const select = document.getElementById('filtroAno') as HTMLSelectElement;
  if (!select) return;
  const anoAtual = new Date().getFullYear();
  select.innerHTML = '';
  for (let i = anoAtual - 1; i <= anoAtual + 4; i++) {
    const opt = document.createElement('option');
    opt.value = i.toString();
    opt.text = i.toString();
    if (i === anoAtual) opt.selected = true;
    select.appendChild(opt);
  }
}

/**
 * Lógica principal de processamento de dados
 */
async function atualizarDadosDashboard(): Promise<void> {
  const filtroMes = document.getElementById('filtroMes') as HTMLSelectElement;
  const filtroAno = document.getElementById('filtroAno') as HTMLSelectElement;
  const filtroFamiliar = document.getElementById(
    'filtroFamiliar'
  ) as HTMLSelectElement;
  const user = auth.currentUser;

  if (!user || !filtroMes || !filtroAno) return;

  const mesSel = filtroMes.value;
  const anoSel = filtroAno.value;
  let uidAlvo: string | string[] = user.uid;

  if (filtroFamiliar && filtroFamiliar.value === 'todos') {
    uidAlvo = JSON.parse(filtroFamiliar.dataset.allIds || '[]');
  } else if (filtroFamiliar) {
    uidAlvo = filtroFamiliar.value;
  }

  // Definição das datas para filtro visual
  const startDateVisual =
    mesSel === 'todos' ? `${anoSel}-01-01` : `${anoSel}-${mesSel}-01`;
  const endDate =
    mesSel === 'todos' ? `${anoSel}-12-31` : `${anoSel}-${mesSel}-31`;

  // Definição da data de QUERY (Busca no Banco)
  // Se selecionou um mês específico, buscamos 1 mês antes para pegar compras de cartão
  // que fecharam antes do dia 01 mas vencem neste mês.
  let startDateQuery = startDateVisual;

  if (mesSel !== 'todos') {
    const [ano, mes] = startDateVisual.split('-').map(Number);
    // Recua 1 mês na data para a busca no banco
    const dataRecuo = new Date(ano, mes - 2, 1);
    startDateQuery = dataRecuo.toISOString().split('T')[0];
    console.log(
      `🔍 Query Despesas ajustada para: ${startDateQuery} (Mês selecionado: ${mesSel})`
    );
  }

  try {
    // Receitas geralmente são regime de caixa, mantemos a busca exata
    const qRec = query(
      collection(db, 'receitas'),
      where('userId', Array.isArray(uidAlvo) ? 'in' : '==', uidAlvo),
      where('data', '>=', startDateVisual),
      where('data', '<=', endDate)
    );

    // Despesas usam a data expandida para capturar faturas de cartão
    const qDesp = query(
      collection(db, 'despesas'),
      where('userId', Array.isArray(uidAlvo) ? 'in' : '==', uidAlvo),
      where('data', '>=', startDateQuery),
      where('data', '<=', endDate)
    );

    const [snapRec, snapDesp] = await Promise.all([
      getDocs(qRec),
      getDocs(qDesp),
    ]);

    let totalRec = 0,
      totalDesp = 0,
      totalPend = 0,
      totalPago = 0,
      totalCartao = 0;
    const catMap: { [key: string]: number } = {};
    const famMap: { [key: string]: number } = {};
    const vencProx: Despesa[] = [];

    const hoje = new Date();
    const limiteProx = new Date();
    limiteProx.setDate(hoje.getDate() + 7);

    snapRec.forEach((d) => (totalRec += Number(d.data().valor)));

    snapDesp.forEach((docSnap) => {
      const d = docSnap.data() as Despesa;
      const val = Number(d.valor);

      const [y, m, dia] = d.data.split('-').map(Number);
      let mesComp = m - 1;
      let anoComp = y;

      // Ajuste de competência para cartão de crédito
      if (
        d.formaPagamento === 'cartao_credito' &&
        d.cartaoId &&
        cartoesCache[d.cartaoId]
      ) {
        if (dia >= cartoesCache[d.cartaoId].diaFechamento) {
          mesComp++;
          if (mesComp > 11) {
            mesComp = 0;
            anoComp++;
          }
        }
      }

      // Verifica se a despesa (após ajuste do cartão) pertence ao mês visual selecionado
      const pertenceAoPeriodo =
        mesSel === 'todos'
          ? anoComp === Number(anoSel)
          : mesComp === Number(mesSel) - 1 && anoComp === Number(anoSel);

      if (pertenceAoPeriodo) {
        totalDesp += val;
        if (d.pago || d.status === 'pago') totalPago += val;
        else totalPend += val;

        if (d.formaPagamento === 'cartao_credito') totalCartao += val;

        catMap[d.categoria] = (catMap[d.categoria] || 0) + val;

        const nomeResponsavel = nomesMembrosCache[d.userId] || 'Outro';
        famMap[nomeResponsavel] = (famMap[nomeResponsavel] || 0) + val;

        const dVenc = new Date(d.data + 'T12:00:00');
        // Para vencimentos próximos, usamos a data original, mas só exibimos se não estiver pago
        if (!d.pago && dVenc >= hoje && dVenc <= limiteProx) {
          vencProx.push({ ...d, id: docSnap.id } as Despesa);
        }
      }
    });

    renderizarCards(totalRec, totalDesp, totalPago, totalPend, totalCartao);
    renderizarVencimentos(vencProx);
    renderizarGraficos(totalRec, totalDesp, catMap, famMap);
    await carregarFluxoAnual(anoSel, uidAlvo);
    await carregarGraficoCartoes(mesSel, anoSel, uidAlvo);
  } catch (e) {
    console.error('Erro ao atualizar dashboard:', e);
  }
}

function renderizarCards(
  rec: number,
  desp: number,
  pago: number,
  pend: number,
  cartao: number
): void {
  const fmt = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const ids = {
    dashReceitas: rec,
    dashDespesas: desp,
    dashSaldo: rec - pago,
    dashPendente: pend,
    dashProjecao: rec - desp,
  };

  Object.entries(ids).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.innerText = fmt(val);
  });

  const elCartao = document.getElementById('dashCartoes');
  if (elCartao) elCartao.innerText = `Cartão: ${fmt(cartao)}`;
}

function renderizarVencimentos(lista: Despesa[]): void {
  const container = document.getElementById('listaVencimentos');
  if (!container) return;

  if (lista.length === 0) {
    container.innerHTML =
      '<p class="text-center text-gray-400 text-sm py-10">Nenhuma conta próxima.</p>';
    return;
  }

  container.innerHTML = lista
    .sort((a, b) => a.data.localeCompare(b.data))
    .map(
      (item) => `
      <div class="flex items-center justify-between p-2 bg-gray-50 rounded-lg border-l-4 border-orange-400">
          <div class="flex-1 min-w-0">
              <p class="text-xs font-bold text-gray-800 truncate">${item.descricao}</p>
              <p class="text-[10px] text-gray-500">${item.data.split('-').reverse().join('/')}</p>
          </div>
          <p class="text-xs font-bold text-red-600 ml-2">${item.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
      </div>
    `
    )
    .join('');
}

function renderizarGraficos(
  rec: number,
  desp: number,
  catMap: any,
  famMap: any
): void {
  const ChartLib = (window as any).Chart;
  if (!ChartLib) return;

  if (chartBurnRate) chartBurnRate.destroy();
  const perc = rec > 0 ? Math.min(Math.round((desp / rec) * 100), 100) : 0;
  const txtBurn = document.getElementById('txtBurnRate');
  if (txtBurn) txtBurn.innerText = `${perc}%`;

  chartBurnRate = new ChartLib(document.getElementById('graficoBurnRate'), {
    type: 'doughnut',
    data: {
      datasets: [
        {
          data: [perc, 100 - perc],
          backgroundColor: [perc > 85 ? '#ef4444' : '#3b82f6', '#f3f4f6'],
          borderWidth: 0,
        },
      ],
    },
    options: {
      cutout: '80%',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { tooltip: { enabled: false } },
    },
  });

  if (chartCategorias) chartCategorias.destroy();
  chartCategorias = new ChartLib(document.getElementById('graficoCategorias'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(catMap),
      datasets: [
        {
          data: Object.values(catMap),
          backgroundColor: [
            '#EF4444',
            '#F59E0B',
            '#10B981',
            '#3B82F6',
            '#6366F1',
            '#EC4899',
            '#8B5CF6',
            '#9CA3AF',
          ],
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 12, font: { size: 10 } },
        },
      },
    },
  });

  if (chartFamiliar) chartFamiliar.destroy();
  chartFamiliar = new ChartLib(document.getElementById('graficoFamiliar'), {
    type: 'pie',
    data: {
      labels: Object.keys(famMap),
      datasets: [
        {
          data: Object.values(famMap),
          backgroundColor: [
            '#3b82f6',
            '#10b981',
            '#f59e0b',
            '#ef4444',
            '#8b5cf6',
          ],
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

async function carregarFluxoAnual(
  ano: string,
  uid: string | string[]
): Promise<void> {
  const ChartLib = (window as any).Chart;
  if (!ChartLib) return;
  if (chartFluxo) chartFluxo.destroy();

  const qRec = query(
    collection(db, 'receitas'),
    where('userId', Array.isArray(uid) ? 'in' : '==', uid),
    where('data', '>=', `${ano}-01-01`),
    where('data', '<=', `${ano}-12-31`)
  );
  const qDesp = query(
    collection(db, 'despesas'),
    where('userId', Array.isArray(uid) ? 'in' : '==', uid),
    where('data', '>=', `${ano}-01-01`),
    where('data', '<=', `${ano}-12-31`)
  );

  const [sRec, sDesp] = await Promise.all([getDocs(qRec), getDocs(qDesp)]);

  const recs = Array(12).fill(0),
    desps = Array(12).fill(0),
    saldos = Array(12).fill(0);

  sRec.forEach((d) => {
    const m = parseInt(d.data().data.split('-')[1]) - 1;
    recs[m] += Number(d.data().valor);
  });
  sDesp.forEach((d) => {
    const m = parseInt(d.data().data.split('-')[1]) - 1;
    desps[m] += Number(d.data().valor);
  });
  recs.forEach((r, i) => (saldos[i] = r - desps[i]));

  chartFluxo = new ChartLib(document.getElementById('graficoFluxo'), {
    type: 'bar',
    data: {
      labels: [
        'Jan',
        'Fev',
        'Mar',
        'Abr',
        'Mai',
        'Jun',
        'Jul',
        'Ago',
        'Set',
        'Out',
        'Nov',
        'Dez',
      ],
      datasets: [
        {
          type: 'line',
          label: 'Saldo',
          data: saldos,
          borderColor: '#2563eb',
          tension: 0.3,
          fill: false,
        },
        { label: 'Receitas', data: recs, backgroundColor: '#4ade80' },
        { label: 'Despesas', data: desps, backgroundColor: '#f87171' },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });
}

/**
 * LÓGICA ALTERADA: Visualização por Status (Saldo Devedor)
 * Objetivo: Mostrar tudo que está 'pendente' para refletir o uso real do limite do cartão,
 * independente da data da compra ou da parcela.
 */
async function carregarGraficoCartoes(
  _mesSel: string, // Corrigido TS6133
  _anoSel: string, // Corrigido TS6133
  uid: string | string[]
): Promise<void> {
  const ChartLib = (window as any).Chart;
  if (!ChartLib) return;
  if (chartCartoes) chartCartoes.destroy();

  console.log(`🔎 ANÁLISE DE LIMITE DE CARTÕES (Cores Automáticas)`);

  const q = query(
    collection(db, 'despesas'),
    where('userId', Array.isArray(uid) ? 'in' : '==', uid)
  );

  const snap = await getDocs(q);
  const porCartaoId: { [key: string]: number } = {};

  console.log(`📄 Documentos analisados: ${snap.size}`);

  snap.forEach((docSnap) => {
    const d = docSnap.data() as Despesa;
    const valor = Number(d.valor);

    const formaPagamento = (d.formaPagamento || '').toLowerCase().trim();

    // 1. Verifica se é cartão
    const ehCartao =
      formaPagamento.includes('cart') || formaPagamento.includes('credito');
    if (!ehCartao) return;

    // 2. Verifica se tem vínculo com ID
    if (!d.cartaoId) return;

    // 3. Lógica de Status (Pendente soma no limite)
    const estaPendente = d.status === 'pendente' || d.pago === false;

    if (estaPendente) {
      porCartaoId[d.cartaoId] = (porCartaoId[d.cartaoId] || 0) + valor;
    }
  });

  console.log('📊 Saldo Devedor por Cartão:', porCartaoId);

  // Preparar dados para o gráfico
  const labelsGrafico: string[] = [];
  const valoresGrafico: number[] = [];

  Object.entries(porCartaoId).forEach(([id, valor]) => {
    const nome = cartoesCache[id] ? cartoesCache[id].nome : 'Cartão Excluído';
    labelsGrafico.push(nome);
    valoresGrafico.push(valor);
  });

  // --- GERADOR DE CORES AUTOMÁTICO (HSL) ---
  const totalCartoes = labelsGrafico.length;
  const backgroundColors = labelsGrafico.map((_, index) => {
    // Cálculo do Matiz (Hue): Divide 360 graus pelo número de cartões.
    const hue = Math.floor((index * 360) / (totalCartoes || 1));
    return `hsl(${hue}, 70%, 50%)`;
  });

  // Renderizar Gráfico
  chartCartoes = new ChartLib(document.getElementById('graficoCartoes'), {
    type: 'bar',
    data: {
      labels: labelsGrafico,
      datasets: [
        {
          label: 'Limite Utilizado (Pendente)',
          data: valoresGrafico,
          backgroundColor: backgroundColors, // Cores geradas automaticamente
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true } },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (context: any) {
              let label = context.dataset.label || '';
              if (label) {
                label += ': ';
              }
              if (context.parsed.y !== null) {
                label += new Intl.NumberFormat('pt-BR', {
                  style: 'currency',
                  currency: 'BRL',
                }).format(context.parsed.y);
              }
              return label;
            },
          },
        },
      },
    },
  });

  // Atualizar as barras de progresso do limite
  renderizarUsoLimite(porCartaoId);
}
/**
 * Renderiza as barras de progresso de uso do limite com alertas visuais
 */
function renderizarUsoLimite(gastosPorId: { [key: string]: number }): void {
  const container = document.getElementById('usoLimiteCartoes');
  if (!container) return;

  let html = '';
  const PERCENTUAL_ALERTA = 80;

  // Itera pelos cartões no cache (objetos completos com ID e Limite)
  Object.values(cartoesCache).forEach((cartao) => {
    // Busca o gasto usando o ID do cartão, não o nome
    const gasto = gastosPorId[cartao.id!] || 0;
    const limite = Number(cartao.limite) || 0;
    const porcentagem = limite > 0 ? Math.min((gasto / limite) * 100, 100) : 0;

    const estaEmAlerta = porcentagem >= PERCENTUAL_ALERTA;

    const corBarra =
      porcentagem > 90
        ? 'bg-red-600'
        : estaEmAlerta
          ? 'bg-orange-500'
          : 'bg-purple-600';

    html += `
      <div class="mb-4">
        <div class="flex justify-between items-center mb-1">
          <span class="text-xs font-bold ${estaEmAlerta ? 'text-red-600' : 'text-gray-700'}">
            ${cartao.nome} ${estaEmAlerta ? '⚠️' : ''}
          </span>
          <span class="text-[10px] ${estaEmAlerta ? 'text-red-600 font-bold' : 'text-gray-500'}">
            ${gasto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} / ${limite.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </span>
        </div>
        <div class="w-full bg-gray-200 rounded-full h-2.5">
          <div class="${corBarra} h-2.5 rounded-full transition-all duration-700" style="width: ${porcentagem}%"></div>
        </div>
        ${estaEmAlerta ? `<p class="text-[9px] text-red-500 mt-1 font-bold italic">Atenção: Limite próximo do fim (${porcentagem.toFixed(1)}%)</p>` : ''}
      </div>
    `;
  });

  container.innerHTML =
    html ||
    '<p class="text-center text-gray-400 text-sm py-4">Nenhum gasto em cartões para este período.</p>';
}

// Vinculação global
(window as any).initDashboard = initDashboard;
(window as any).carregarResumo = atualizarDadosDashboard;
