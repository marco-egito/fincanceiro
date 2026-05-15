import type { EventoInvestimento } from '../../services/db/EventosInvestimentoRepository';
import type { Investimento } from '../../services/db/InvestimentosRepository';

export interface CarteiraItem {
  qtd: number;
  custoTotal: number;
  dividendos: number;
  precoAtual: number;
  tipo: string;
}

interface RankingItem {
  ticker: string;
  item: CarteiraItem;
  yoc: number;
  evolucaoMes: number;
}

interface InvestmentChartPoint {
  name: string;
  [key: string]: number | string;
}

export interface InvestmentMetricsResult {
  carteira: Record<string, CarteiraItem>;
  totalAplicado: number;
  patrimonioAtual: number;
  lucroPrejuizo: number;
  rendimentos: EventoInvestimento[];
  vendas: EventoInvestimento[];
  totalRendimentos: number;
  chartAportesData: InvestmentChartPoint[];
  chartProventosData: InvestmentChartPoint[];
  chartSetoresData: { name: string; value: number }[];
  chartRentData: { name: string; Rentabilidade: number }[];
  rankingYoc: RankingItem[];
  ativosEmCarteira: string[];
  colors: string[];
}

const MAP_SETORES: Record<string, string> = {
  ITUB4: 'Financeiro',
  BBAS3: 'Financeiro',
  BBDC4: 'Financeiro',
  SANB11: 'Financeiro',
  VALE3: 'Materiais Basicos',
  CSNA3: 'Materiais Basicos',
  GGBR4: 'Materiais Basicos',
  PETR4: 'Energia/Petroleo',
  PRIO3: 'Energia/Petroleo',
  EGIE3: 'Utilidade Publica',
  TAEE11: 'Utilidade Publica',
  TRPL4: 'Utilidade Publica',
  WEGE3: 'Bens Industriais',
  HGLG11: 'FII Logistico',
  KNRI11: 'FII Hibrido',
  MXRF11: 'FII Papel',
  HCTR11: 'FII Papel',
  IVVB11: 'Exterior',
  BOVA11: 'Indice Bovespa',
};

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#6366f1', '#ec4899'];

export function buildInvestmentMetrics(
  investimentos: Investimento[],
  eventos: EventoInvestimento[],
  precosCache: Record<string, number>
): InvestmentMetricsResult {
  const carteira = investimentos.reduce<Record<string, CarteiraItem>>((acc, investimento) => {
    if (!acc[investimento.ticker]) {
      acc[investimento.ticker] = {
        qtd: 0,
        custoTotal: 0,
        dividendos: 0,
        precoAtual: precosCache[investimento.ticker] || 0,
        tipo: investimento.tipo,
      };
    }

    acc[investimento.ticker].qtd += investimento.quantidade;
    acc[investimento.ticker].custoTotal += investimento.valorTotal;
    acc[investimento.ticker].precoAtual = precosCache[investimento.ticker] || acc[investimento.ticker].precoAtual;
    return acc;
  }, {});

  eventos.forEach((evento) => {
    const item = carteira[evento.ticker];
    if (!item) {
      return;
    }

    if (evento.tipo === 'venda' || evento.tipo === 'resgate') {
      const prop =
        evento.quantidade && item.qtd > 0
          ? evento.quantidade / item.qtd
          : item.custoTotal > 0
            ? evento.valor / item.custoTotal
            : 0;
      item.custoTotal -= item.custoTotal * prop;
      item.qtd -= evento.quantidade || 0;
      if (item.qtd < 0) item.qtd = 0;
      if (item.custoTotal < 0) item.custoTotal = 0;
      return;
    }

    if (['dividendos', 'jcp', 'rendimento'].includes(evento.tipo)) {
      item.dividendos += evento.valor - (evento.impostoRetido || 0);
    }
  });

  const totalAplicado = Object.values(carteira).reduce((acc, item) => acc + item.custoTotal, 0);
  const patrimonioAtual = Object.values(carteira).reduce((acc, item) => {
    if (item.qtd <= 0.0001) {
      return acc;
    }

    const valorAtual =
      item.tipo === 'Renda Fixa'
        ? item.custoTotal + item.dividendos
        : item.precoAtual && item.precoAtual > 0
          ? item.precoAtual * item.qtd
          : item.custoTotal;

    return acc + valorAtual;
  }, 0);

  const rendimentos = eventos.filter((evento) => evento.tipo !== 'venda' && evento.tipo !== 'resgate');
  const vendas = eventos.filter((evento) => evento.tipo === 'venda' || evento.tipo === 'resgate');
  const totalRendimentos = rendimentos.reduce((acc, item) => acc + Number(item.valor - (item.impostoRetido || 0)), 0);
  const lucroPrejuizo = patrimonioAtual + totalRendimentos - totalAplicado;

  const mesesMap: Record<string, { aporte: number; rendimento: number }> = {};

  investimentos.forEach((investimento) => {
    if (!investimento.data) {
      return;
    }

    const mes = investimento.data.slice(0, 7);
    if (!mesesMap[mes]) {
      mesesMap[mes] = { aporte: 0, rendimento: 0 };
    }
    mesesMap[mes].aporte += investimento.valorTotal;
  });

  rendimentos.forEach((evento) => {
    if (!evento.data) {
      return;
    }

    const mes = evento.data.slice(0, 7);
    if (!mesesMap[mes]) {
      mesesMap[mes] = { aporte: 0, rendimento: 0 };
    }
    mesesMap[mes].rendimento += evento.valor - (evento.impostoRetido || 0);
  });

  const mesesOrdenados = Object.keys(mesesMap).sort();
  let aporteAcumulado = 0;

  const chartAportesData = mesesOrdenados.map((mes) => {
    aporteAcumulado += mesesMap[mes].aporte;
    return { name: mes, 'Total Aportado': aporteAcumulado };
  });

  const chartProventosData = mesesOrdenados.slice(-12).map((mes) => ({
    name: mes,
    Proventos: mesesMap[mes].rendimento,
  }));

  let rendimentoAcumulado = 0;
  const chartRentData = mesesOrdenados.slice(-12).map((mes) => {
    const aporteAcumuladoNoMes = Number(
      chartAportesData.find((item) => item.name === mes)?.['Total Aportado'] || 0
    );
    rendimentoAcumulado += mesesMap[mes].rendimento;
    const rentabilidade = aporteAcumuladoNoMes > 0 ? (rendimentoAcumulado / aporteAcumuladoNoMes) * 100 : 0;
    return {
      name: mes,
      Rentabilidade: Number(rentabilidade.toFixed(2)),
    };
  });

  const agrupadoPorSetor = Object.entries(carteira).reduce<Record<string, number>>((acc, [ticker, item]) => {
    if (item.qtd <= 0.0001) {
      return acc;
    }

    const setor = MAP_SETORES[ticker] || item.tipo || 'Outros';
    const valorAtual =
      item.tipo === 'Renda Fixa'
        ? item.custoTotal + item.dividendos
        : item.precoAtual && item.precoAtual > 0
          ? item.precoAtual * item.qtd
          : item.custoTotal;

    acc[setor] = (acc[setor] || 0) + valorAtual;
    return acc;
  }, {});

  const chartSetoresData = Object.keys(agrupadoPorSetor).map((key) => ({
    name: key,
    value: agrupadoPorSetor[key],
  }));

  const rankingYoc = Object.keys(carteira)
    .map((ticker) => {
      const item = carteira[ticker];
      const yoc = item.custoTotal > 0 ? (item.dividendos / item.custoTotal) * 100 : 0;
      return {
        ticker,
        item,
        yoc,
        evolucaoMes: item.dividendos / 12,
      };
    })
    .filter((entry) => entry.item.dividendos > 0)
    .sort((left, right) => right.item.dividendos - left.item.dividendos);

  const ativosEmCarteira = Object.entries(carteira)
    .filter(([, item]) => item.qtd > 0.0001)
    .map(([ticker]) => ticker);

  return {
    carteira,
    totalAplicado,
    patrimonioAtual,
    lucroPrejuizo,
    rendimentos,
    vendas,
    totalRendimentos,
    chartAportesData,
    chartProventosData,
    chartSetoresData,
    chartRentData,
    rankingYoc,
    ativosEmCarteira,
    colors: COLORS,
  };
}
