import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ConfigRepository } from '../../services/db/ConfigRepository';
import { CategoriasConfig } from './CategoriasConfig';
import toast from 'react-hot-toast';

export const ConfiguracoesMain = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('metas');
  const [saving, setSaving] = useState(false);

  // States para Formulário de Metas/Gerais
  const [metaGastos, setMetaGastos] = useState(0);
  const [saldoCaixa, setSaldoCaixa] = useState(0);

  useEffect(() => {
    if (!currentUser) return;
    const repo = new ConfigRepository(currentUser.uid);
    const unsub = repo.listenConfig((cfg) => {
       setMetaGastos(cfg.metaGlobalGastos);
       setSaldoCaixa(cfg.saldoCaixaPCD);
    });
    return () => unsub();
  }, [currentUser]);

  const handleSalvarGeral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
       const repo = new ConfigRepository(currentUser.uid);
       await repo.updateConfig({
          metaGlobalGastos: Number(metaGastos),
          saldoCaixaPCD: Number(saldoCaixa),
       });
       toast.success('Configurações salvas!');
    } catch(err) {
       toast.error('Erro ao salvar');
    }
    setSaving(false);
  };

  const tabs = [
    { id: 'metas', label: 'Preferências e Metas', icon: 'fa-bullseye' },
    { id: 'categorias', label: 'Gestão de Categorias', icon: 'fa-tags' },
    { id: 'familia', label: 'Convites Familiares', icon: 'fa-users' },
  ];

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      
      <div className="mb-4">
        <h1 className="text-3xl font-black text-slate-800 tracking-tight">Painel de Controle</h1>
        <p className="text-slate-500 mt-2">Dite as regras de negócio de todo o módulo financeiro.</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
         {tabs.map(tab => (
            <button
               key={tab.id}
               onClick={() => setActiveTab(tab.id)}
               className={`flex items-center gap-2 px-6 py-4 font-bold text-sm border-b-2 transition-all ${activeTab === tab.id ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'}`}
            >
               <i className={`fa-solid ${tab.icon}`}></i> {tab.label}
            </button>
         ))}
      </div>

      {/* TABS CONTENT */}
      <div>
         
         {activeTab === 'metas' && (
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 max-w-2xl">
               <h2 className="text-xl font-bold text-slate-700 mb-6 flex items-center gap-2"><i className="fa-solid fa-gears text-blue-500"></i> Metas Gerais do Workspace</h2>
               <form onSubmit={handleSalvarGeral} className="space-y-6">
                  <div>
                     <label className="block font-bold text-sm text-slate-600 mb-2">Meta de Gastos Mensal (Dashboard)</label>
                     <p className="text-xs text-slate-400 mb-2">Se os seus gastos totais passarem desse valor, o layout fica em Alerta Vermelho.</p>
                     <div className="relative">
                        <span className="absolute left-4 top-3.5 text-slate-400 font-bold">R$</span>
                        <input type="number" value={metaGastos} onChange={e=>setMetaGastos(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 py-3 font-bold text-slate-700 outline-none focus:border-blue-500" />
                     </div>
                  </div>

                  <div>
                     <label className="block font-bold text-sm text-slate-600 mb-2">Saldo em Caixa Fisico / PCD</label>
                     <p className="text-xs text-slate-400 mb-2">Dinheiro que não está medido com um 'Banco' atrelado e que soma no patrimônio livre na view de Investimentos.</p>
                     <div className="relative">
                        <span className="absolute left-4 top-3.5 text-slate-400 font-bold">R$</span>
                        <input type="number" value={saldoCaixa} onChange={e=>setSaldoCaixa(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 py-3 font-bold text-slate-700 outline-none focus:border-blue-500" />
                     </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                     <button disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-8 py-3 rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2">
                        {saving ? <i className="fa-solid fa-circle-notch fa-spin"></i> : <i className="fa-solid fa-check"></i>}
                        Salvar Metas
                     </button>
                  </div>
               </form>
            </div>
         )}

         {activeTab === 'categorias' && (
            <div className="-mx-8">
               <CategoriasConfig hideHeader />
            </div>
         )}

         {activeTab === 'familia' && (
            <div className="bg-white p-12 text-center rounded-3xl shadow-sm border border-slate-100 border-dashed max-w-2xl">
               <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300 text-3xl">
                  <i className="fa-solid fa-users"></i>
               </div>
               <h3 className="text-slate-600 font-bold text-lg mb-2">Sistema de Gestão Familiar</h3>
               <p className="text-sm text-slate-400 mb-6">Em breve as chamadas do App legado de convite via Link serão mapeadas aqui.</p>
               <button disabled className="bg-slate-100 text-slate-400 font-bold px-6 py-2 rounded-lg cursor-not-allowed">
                  Módulo Desativado
               </button>
            </div>
         )}
      </div>

    </div>
  );
};
