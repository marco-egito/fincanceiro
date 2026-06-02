import { useState, useEffect } from 'react';
import { Receita, ReceitasRepository } from '../services/db/ReceitasRepository';
import { Despesa, DespesasRepository } from '../services/db/DespesasRepository';
import { ContaBancaria, ContasRepository } from '../services/db/ContasRepository';
import { Investimento, InvestimentosRepository } from '../services/db/InvestimentosRepository';
import { Assinatura, AssinaturasRepository } from '../services/db/AssinaturasRepository';

export interface MensalFlow {
  mesAno: string; 
  receitas: number;
  despesas: number;
  saldo: number;
}

export interface CategoriaTotal {
  categoriaId: string;
  total: number;
}

export interface AlocacaoAsset {
  nome: string;
  valor: number;
  cor: string;
}

export interface RelatoriosData {
  loading: boolean;
  patrimonioLiquido: number;
  liquidez: number;
  totalInvestido: number;
  custoVidaFixo: number;
  rendaPassivaEstimada: number;
  mesesSobrevivencia: number;
  taxaPoupanca: number;
  fluxoAnual: MensalFlow[];
  topCategorias: CategoriaTotal[];
  alocacao: AlocacaoAsset[];
}

export function useRelatoriosData(userId: string | undefined): RelatoriosData {
  const [loading, setLoading] = useState(true);
  
  const [receitas, setReceitas] = useState<Receita[]>([]);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);
  const [assinaturas, setAssinaturas] = useState<Assinatura[]>([]);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const recRepo = new ReceitasRepository(userId);
    const desRepo = new DespesasRepository(userId);
    const contRepo = new ContasRepository(userId);
    const invRepo = new InvestimentosRepository();
    const assRepo = new AssinaturasRepository(userId);

    const unsubRec = recRepo.listenReceitas('all', 'all', [userId], (data) => setReceitas(data));
    const unsubDes = desRepo.listenDespesas('all', 'all', [userId], (data) => setDespesas(data));
    const unsubContas = contRepo.listenContas((data) => setContas(data));
    const unsubInv = invRepo.listenInvestimentos([userId], (data) => setInvestimentos(data));
    const unsubAss = assRepo.listenAssinaturas([userId], (data) => setAssinaturas(data));

    const t = setTimeout(() => setLoading(false), 1500);

    return () => {
      clearTimeout(t);
      unsubRec();
      unsubDes();
      unsubContas();
      unsubInv();
      unsubAss();
    };
  }, [userId]);

  // --- CÁLCULOS FINANCEIROS ---
  let liquidez = 0;
  contas.forEach(c => liquidez += (c.saldoInicial || 0));
  
  let totalInvestido = 0;
  investimentos.forEach(i => totalInvestido += (i.valorTotal || 0));
  
  let dividaCurtoPrazo = 0;
  despesas.forEach(d => {
    if (d.status === 'pendente' || !d.pago) dividaCurtoPrazo += d.valor;
  });

  const patrimonioLiquido = liquidez + totalInvestido - dividaCurtoPrazo;

  // Custo de Vida Fixo (Soma das mensalidades de assinaturas ativas)
  let custoVidaFixo = 0;
  assinaturas.forEach(a => {
    if (a.status === 'ativa') custoVidaFixo += a.valorBase;
  });

  // Liberdade Financeira
  const rendaPassivaEstimada = totalInvestido * 0.008; // Taxa conservadora de 0.8% ao mês
  const mesesSobrevivencia = custoVidaFixo > 0 ? (patrimonioLiquido / custoVidaFixo) : 0;

  // Fluxo Anual e Taxa de Poupança (Baseado nos ultimos 12 meses)
  const fluxoMap: Record<string, { receitas: number, despesas: number }> = {};
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const k = `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    fluxoMap[k] = { receitas: 0, despesas: 0 };
  }

  receitas.forEach(r => {
    if (!r.data) return;
    const [ano, mes] = r.data.split('-');
    const k = `${mes}/${ano}`;
    if (fluxoMap[k]) fluxoMap[k].receitas += r.valor;
  });

  despesas.forEach(d => {
    if (!d.data) return;
    const [ano, mes] = d.data.split('-');
    const k = `${mes}/${ano}`;
    if (fluxoMap[k]) fluxoMap[k].despesas += d.valor;
  });

  let totalReceitas12m = 0;
  let totalDespesas12m = 0;

  const fluxoAnual: MensalFlow[] = Object.keys(fluxoMap).map(k => {
    totalReceitas12m += fluxoMap[k].receitas;
    totalDespesas12m += fluxoMap[k].despesas;
    return {
      mesAno: k,
      receitas: fluxoMap[k].receitas,
      despesas: fluxoMap[k].despesas,
      saldo: fluxoMap[k].receitas - fluxoMap[k].despesas
    };
  });

  const taxaPoupanca = totalReceitas12m > 0 
    ? ((totalReceitas12m - totalDespesas12m) / totalReceitas12m) * 100 
    : 0;

  // Top Categorias do Ano Atual
  const catMap: Record<string, number> = {};
  const currentYear = new Date().getFullYear().toString();
  despesas.forEach(d => {
    if (d.data?.startsWith(currentYear)) {
      const cat = d.categoriaId || d.categoria || 'Sem Categoria';
      catMap[cat] = (catMap[cat] || 0) + d.valor;
    }
  });

  const topCategorias: CategoriaTotal[] = Object.keys(catMap)
    .map(k => ({ categoriaId: k, total: catMap[k] }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  // Distribuição da Carteira (Asset Allocation)
  const alocMap: Record<string, number> = {};
  investimentos.forEach(i => {
    const tipo = i.tipo || 'Outros Investimentos';
    alocMap[tipo] = (alocMap[tipo] || 0) + (i.valorTotal || 0);
  });

  const alocacao: AlocacaoAsset[] = [];
  if (liquidez > 0) alocacao.push({ nome: 'Contas Correntes', valor: liquidez, cor: '#3b82f6' }); // Blue
  
  const colors = ['#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];
  let colorIdx = 0;
  Object.keys(alocMap).forEach(k => {
    alocacao.push({ nome: k, valor: alocMap[k], cor: colors[colorIdx % colors.length] });
    colorIdx++;
  });

  return { 
    loading, 
    patrimonioLiquido, 
    liquidez, 
    totalInvestido, 
    custoVidaFixo, 
    rendaPassivaEstimada, 
    mesesSobrevivencia, 
    taxaPoupanca, 
    fluxoAnual, 
    topCategorias, 
    alocacao 
  };
}
