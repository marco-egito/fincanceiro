import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { InvestimentosRepository, Investimento } from '../services/db/InvestimentosRepository';
import { EventosInvestimentoRepository, EventoInvestimento } from '../services/db/EventosInvestimentoRepository';

export const Investimentos = () => {
  const { currentUser } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'aportes'|'carteira'|'eventos'|'vendas'|'evolucao'>('aportes');
  
  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);
  const [eventos, setEventos] = useState<EventoInvestimento[]>([]);
  
  // Modals state
  const [isAporteModalOpen, setAporteModalOpen] = useState(false);
  const [isEventoModalOpen, setEventoModalOpen] = useState(false);
  const [isVendaModalOpen, setVendaModalOpen] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    const invRepo = new InvestimentosRepository();
    const evtRepo = new EventosInvestimentoRepository();

    const unsubInv = invRepo.listenInvestimentos([currentUser.uid], (data) => setInvestimentos(data));
    const unsubEvt = evtRepo.listenEventos([currentUser.uid], (data) => setEventos(data));

    return () => {
       unsubInv();
       unsubEvt();
    }
  }, [currentUser]);

  // Derive computations... (simplified for visual parity)
  const totalAplicado = investimentos.reduce((sum, item) => sum + Number(item.valorTotal), 0);
  const rendimentos = eventos.filter(e => e.tipo !== 'venda');
  const vendas = eventos.filter(e => e.tipo === 'venda');
  const totalRendimentos = rendimentos.reduce((sum, item) => sum + Number(item.valor), 0);

  return (
    <div className="animate-fade-in space-y-6">
      
      {/* FILTROS TOP */}
      <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
        <div id="invest-filters" className="flex items-center gap-1 bg-white border border-slate-200 p-1.5 rounded-xl shadow-sm w-fit max-w-full overflow-x-auto">
          <select id="filtro-mes" className="w-auto min-w-max bg-transparent border-none text-[10px] font-bold text-slate-600 outline-none cursor-pointer">
            <option value="todos">Todos os meses</option>
            <option value="01">Jan</option><option value="02">Fev</option><option value="03">Mar</option>
            <option value="04">Abr</option><option value="05">Mai</option><option value="06">Jun</option>
            <option value="07">Jul</option><option value="08">Ago</option><option value="09">Set</option>
            <option value="10">Out</option><option value="11">Nov</option><option value="12">Dez</option>
          </select>
          <div className="w-px h-4 bg-slate-300 mx-1 shrink-0"></div>
          <select id="filtro-ano" className="w-auto min-w-max bg-transparent border-none text-[10px] font-bold text-slate-600 outline-none cursor-pointer">
            <option value="todos">Todos os anos</option>
          </select>
          <div className="w-px h-4 bg-slate-300 mx-1 shrink-0"></div>
          <select id="filtro-familia" className="w-auto min-w-max bg-transparent border-none text-[10px] font-bold text-slate-600 outline-none cursor-pointer">
            <option value="todos">Família</option>
          </select>
        </div>
      </div>

      <nav className="flex space-x-2 overflow-x-auto no-scrollbar pb-2" aria-label="Tabs">
        <button className={`btn-tab px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'aportes' ? 'active bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`} onClick={() => setActiveTab('aportes')}>Aportes</button>
        <button className={`btn-tab px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'carteira' ? 'active bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`} onClick={() => setActiveTab('carteira')}>Carteira</button>
        <button className={`btn-tab px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'eventos' ? 'active bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`} onClick={() => setActiveTab('eventos')}>Rendimentos</button>
        <button className={`btn-tab px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'vendas' ? 'active bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`} onClick={() => setActiveTab('vendas')}>Vendas</button>
        <button className={`btn-tab px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'evolucao' ? 'active bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`} onClick={() => setActiveTab('evolucao')}>Evolução</button>
      </nav>

      <div id="investimentos-sections" className="mt-6">
        
        <section id="tab-aportes" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'aportes' ? 'block' : 'hidden'}`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-blue-500">
              <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Total Aplicado</p>
              <h3 className="text-xl font-black text-gray-800">R$ {totalAplicado.toFixed(2)}</h3>
            </div>
            <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-green-500">
              <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Proventos do Período</p>
              <h3 className="text-xl font-black text-gray-800">R$ {totalRendimentos.toFixed(2)}</h3>
            </div>
            <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-orange-500">
              <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Meta de Aportes</p>
              <h3 className="text-xl font-black text-gray-800">0%</h3>
            </div>
          </div>

          <div className="card bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-700 text-sm uppercase">Histórico de Aportes</h3>
              <button onClick={() => setAporteModalOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-xl shadow-lg shadow-blue-100 transition-all transform hover:scale-[1.02] flex items-center gap-2 whitespace-nowrap text-xs">
                <i className="fas fa-plus"></i> Novo Aporte
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-50 uppercase text-[9px] font-black">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Ativo</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Qtd</th>
                    <th className="px-4 py-3">Unit.</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                   {investimentos.map(inv => (
                      <tr key={inv.id}>
                         <td className="px-4 py-3">{inv.data}</td>
                         <td className="px-4 py-3 font-bold text-blue-600">{inv.ticker}</td>
                         <td className="px-4 py-3">{inv.tipo}</td>
                         <td className="px-4 py-3">{inv.quantidade}</td>
                         <td className="px-4 py-3">R$ {Number(inv.valorUnitario).toFixed(2)}</td>
                         <td className="px-4 py-3">R$ {Number(inv.valorTotal).toFixed(2)}</td>
                         <td className="px-4 py-3 text-right">
                           <button className="text-gray-400 hover:text-red-500 p-2"><i className="fas fa-trash"></i></button>
                         </td>
                      </tr>
                   ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* CARTEIRA */}
        <section id="tab-carteira" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'carteira' ? 'block' : 'hidden'}`}>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-blue-600">
                <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Patrimônio Atual</p>
                <h3 className="text-xl font-black text-gray-800">R$ 0,00</h3>
                <p className="text-[10px] font-bold mt-1 text-gray-400">P/L: R$ 0,00</p>
              </div>
              <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-slate-500">
                <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Custo de Aquisição</p>
                <h3 className="text-xl font-black text-gray-800">R$ {totalAplicado.toFixed(2)}</h3>
              </div>
           </div>
           
           <div className="card bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="font-bold text-slate-700 text-sm uppercase mb-6">Detalhamento por Ativo</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[800px]">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-50 uppercase text-[9px] font-black">
                    <th className="px-4 py-3">Ativo</th>
                    <th className="px-4 py-3">Qtd. Total</th>
                    <th className="px-4 py-3">Preço Médio</th>
                    <th className="px-4 py-3">Preço Atual</th>
                    <th className="px-4 py-3">Custo Total</th>
                    <th className="px-4 py-3">Prov. Acum.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50"></tbody>
              </table>
            </div>
          </div>
        </section>

        {/* RENDIMENTOS */}
        <section id="tab-eventos" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'eventos' ? 'block' : 'hidden'}`}>
            <div className="card bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-700 text-sm uppercase">Histórico de Proventos</h3>
              <button onClick={() => setEventoModalOpen(true)} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-xl shadow-lg shadow-green-100 transition-all transform hover:scale-[1.02] flex items-center gap-2 whitespace-nowrap text-xs">
                <i className="fas fa-hand-holding-dollar"></i> Novo Rendimento
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[500px]">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-50 uppercase text-[9px] font-black">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Ativo</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Valor Líquido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {rendimentos.map(evt => (
                        <tr key={evt.id}>
                            <td className="px-4 py-3">{evt.data}</td>
                            <td className="px-4 py-3 font-bold text-blue-600">{evt.ticker}</td>
                            <td className="px-4 py-3 uppercase">{evt.tipo}</td>
                            <td className="px-4 py-3 text-emerald-600 font-bold">R$ {Number(evt.valor).toFixed(2)}</td>
                        </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* VENDAS */}
        <section id="tab-vendas" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'vendas' ? 'block' : 'hidden'}`}>
            <div className="card bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-700 text-sm uppercase">Histórico de Saídas</h3>
              <button onClick={() => setVendaModalOpen(true)} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-xl shadow-lg shadow-red-100 transition-all transform hover:scale-[1.02] flex items-center gap-2 whitespace-nowrap text-xs">
                <i className="fas fa-money-bill-wave"></i> Nova Venda
              </button>
            </div>
            <div className="overflow-x-auto">
               <table className="w-full text-left text-xs min-w-[600px]">
                  <thead>
                     <tr className="text-slate-400 border-b border-slate-50 uppercase text-[9px] font-black">
                     <th className="px-4 py-3">Data</th>
                     <th className="px-4 py-3">Ativo</th>
                     <th className="px-4 py-3">Valor Total</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                      {vendas.map(evt => (
                        <tr key={evt.id}>
                            <td className="px-4 py-3">{evt.data}</td>
                            <td className="px-4 py-3 font-bold text-blue-600">{evt.ticker}</td>
                            <td className="px-4 py-3 text-red-600 font-bold">R$ {Number(evt.valor).toFixed(2)}</td>
                        </tr>
                    ))}
                  </tbody>
               </table>
            </div>
          </div>
        </section>
        
        {/* EVOLUCAO */}
        <section id="tab-evolucao" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'evolucao' ? 'block' : 'hidden'}`}>
           <div className="flex flex-col items-center justify-center p-12 opacity-50">
               <i className="fa-solid fa-chart-line text-6xl text-slate-300 mb-4"></i>
               <h2 className="text-xl font-black text-slate-800">Gráficos de Evolução (Em breve)</h2>
           </div>
        </section>

      </div>

      {/* MODALS */}
      {isAporteModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setAporteModalOpen(false) }}>
           <div className="modal-content border-l-4 border-blue-500">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-plus-circle text-blue-500 mr-2"></i>Novo Aporte</h3>
               <button className="text-gray-400 hover:text-gray-600" onClick={() => setAporteModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>
             <form className="space-y-4">
                {/* Form fields identical to legacy */}
             </form>
           </div>
         </div>
      )}

      {isEventoModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setEventoModalOpen(false) }}>
           <div className="modal-content border-l-4 border-green-500">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-hand-holding-dollar text-green-500 mr-2"></i>Novo Rendimento</h3>
               <button className="text-gray-400 hover:text-gray-600" onClick={() => setEventoModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>
           </div>
         </div>
      )}

      {isVendaModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setVendaModalOpen(false) }}>
           <div className="modal-content border-l-4 border-red-500">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-money-bill-wave text-red-500 mr-2"></i>Nova Venda</h3>
               <button className="text-gray-400 hover:text-gray-600" onClick={() => setVendaModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>
           </div>
         </div>
      )}

    </div>
  );
};
