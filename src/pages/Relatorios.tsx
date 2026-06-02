import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useRelatoriosData } from '../hooks/useRelatoriosData';
import { ConfigRepository, UserConfig } from '../services/db/ConfigRepository';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';

export const Relatorios = () => {
  const { currentUser } = useAuth();
  const { 
    loading, 
    patrimonioLiquido, 
    liquidez, 
    totalInvestido, 
    custoVidaFixo, 
    rendaPassivaEstimada, 
    mesesSobrevivencia, 
    taxaPoupanca, 
    fluxoAnual, 
    alocacao 
  } = useRelatoriosData(currentUser?.uid);

  const [config, setConfig] = useState<UserConfig | null>(null);

  useEffect(() => {
    if (!currentUser) return;

    const configRepo = new ConfigRepository(currentUser.uid);
    const unsubConfig = configRepo.listenConfig((data) => setConfig(data as UserConfig));

    return () => {
      unsubConfig();
    };
  }, [currentUser]);

  const formatCurrency = (val: number) => val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  
  const meta = config?.metaGlobalGastos || 100000;
  const porcentagemMeta = meta > 0 ? Math.min(100, Math.max(0, (patrimonioLiquido / meta) * 100)) : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
         <i className="fa-solid fa-circle-notch fa-spin text-4xl"></i>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center text-blue-500 shadow-inner">
            <i className="fa-solid fa-gem text-xl"></i>
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Wealth Management</h1>
            <p className="text-sm font-medium text-slate-500 mt-1">Análise de longo prazo, patrimônio e liberdade financeira.</p>
          </div>
        </div>
      </div>

      {/* LINHA 1: KPIs Principais */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
         {/* Patrimônio Líquido */}
         <div className="bg-slate-800 rounded-3xl p-6 shadow-xl text-white md:col-span-2 relative overflow-hidden group">
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-blue-500/20 rounded-full blur-3xl group-hover:bg-blue-400/30 transition-all"></div>
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
               <i className="fa-solid fa-building-columns"></i> Patrimônio Líquido (Net Worth)
            </h3>
            <div className="text-4xl font-black mb-1">{formatCurrency(patrimonioLiquido)}</div>
            <div className="flex gap-4 mt-4 mb-6 text-xs font-bold text-slate-400">
               <div className="bg-slate-700/50 px-3 py-2 rounded-lg"><span className="text-blue-400">Liquidez:</span> {formatCurrency(liquidez)}</div>
               <div className="bg-slate-700/50 px-3 py-2 rounded-lg"><span className="text-emerald-400">Investido:</span> {formatCurrency(totalInvestido)}</div>
            </div>
            
            <div>
               <div className="flex justify-between text-xs font-bold mb-2">
                  <span className="text-slate-300">Progresso da Meta de Vida</span>
                  <span className="text-blue-400">{porcentagemMeta.toFixed(1)}% de {formatCurrency(meta)}</span>
               </div>
               <div className="w-full bg-slate-700 rounded-full h-3 overflow-hidden shadow-inner">
                 <div className="bg-blue-500 h-full rounded-full transition-all duration-1000 relative" style={{ width: `${porcentagemMeta}%` }}>
                    <div className="absolute inset-0 bg-white/20 w-full animate-[shimmer_2s_infinite]"></div>
                 </div>
               </div>
            </div>
         </div>

         {/* Liberdade Financeira */}
         <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 relative overflow-hidden">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">Renda Passiva Mensal (Est.)</h3>
            <div className="text-2xl font-black text-emerald-500 mb-1">{formatCurrency(rendaPassivaEstimada)}</div>
            <p className="text-[10px] font-bold text-slate-400 mb-4">Cobre {custoVidaFixo > 0 ? ((rendaPassivaEstimada/custoVidaFixo)*100).toFixed(1) : 0}% do seu Custo Fixo de {formatCurrency(custoVidaFixo)}</p>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
               <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${Math.min(100, (rendaPassivaEstimada/Math.max(1, custoVidaFixo))*100)}%` }}></div>
            </div>
         </div>

         {/* Meses de Sobrevivência */}
         <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">Sobrevivência</h3>
            <div className="text-3xl font-black text-slate-800 mb-1">{mesesSobrevivencia.toFixed(1)} <span className="text-sm text-slate-400">meses</span></div>
            <p className="text-[10px] font-bold text-slate-400">Se você parar de trabalhar hoje, seu patrimônio paga seu Custo Fixo por este período.</p>
         </div>
      </div>

      {/* LINHA 2: Gráficos */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         {/* Asset Allocation */}
         <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-6 flex items-center gap-2">
              <i className="fa-solid fa-chart-pie text-blue-500"></i> Distribuição da Carteira
            </h3>
            <div className="space-y-4">
              {alocacao.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Nenhum ativo registrado.</p>
              ) : (
                alocacao.map((a, i) => {
                  const totalAtivos = liquidez + totalInvestido;
                  const pct = totalAtivos > 0 ? (a.valor / totalAtivos) * 100 : 0;
                  return (
                    <div key={i}>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: a.cor }}></div>
                          <span className="text-slate-700">{a.nome}</span>
                        </div>
                        <span className="text-slate-500">{pct.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: a.cor }}></div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
            <div className="mt-8 pt-4 border-t border-slate-100">
               <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Taxa de Poupança (12 Meses)</h3>
               <div className="text-2xl font-black text-slate-800">{taxaPoupanca.toFixed(1)}%</div>
            </div>
         </div>

         {/* Gráfico de Fluxo Histórico */}
         <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 md:col-span-2 flex flex-col">
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-6 flex items-center gap-2">
              <i className="fa-solid fa-chart-column text-indigo-500"></i> Fluxo de Caixa Anual (12 Meses)
            </h3>
            
            <div className="flex-1 w-full min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%" minHeight={300}>
                <BarChart data={fluxoAnual.slice().reverse()} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="mesAno" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} tickFormatter={(value) => `${value / 1000}k`} />
                  <Tooltip 
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)', fontWeight: 'bold' }}
                    formatter={(value: any) => formatCurrency(value)}
                  />
                  <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px', fontWeight: 'bold', fontSize: '10px' }} />
                  <ReferenceLine y={0} stroke="#cbd5e1" />
                  <Bar dataKey="receitas" name="Receitas" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={30} />
                  <Bar dataKey="despesas" name="Despesas" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
         </div>
      </div>
    </div>
  );
};
