import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { AssinaturasRepository, Assinatura } from '../services/db/AssinaturasRepository';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { AssinaturaModal } from '../components/AssinaturaModal';
import { GeradorAssinaturasModal } from '../components/GeradorAssinaturasModal';
import { ConfirmDialog } from '../components/ConfirmDialog';

import toast from 'react-hot-toast';

export const Assinaturas = () => {
  const { currentUser } = useAuth();
  
  const [assinaturas, setAssinaturas] = useState<Assinatura[]>([]);
  const [categorias, setCategorias] = useState<CategoriaConfig[]>([]);
  
  const [isModalAssinaturaOpen, setIsModalAssinaturaOpen] = useState(false);
  const [isModalGeradorOpen, setIsModalGeradorOpen] = useState(false);
  const [assinaturaToEdit, setAssinaturaToEdit] = useState<Assinatura | undefined>(undefined);
  const [assinaturaToDelete, setAssinaturaToDelete] = useState<Assinatura | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    const repo = new AssinaturasRepository(currentUser.uid);
    // Para simplificar e evitar queries complexas, vamos assumir por enquanto as do usuário logado.
    // Numa versão com regras de familia completas puxariamos todos conectados
    const unsub = repo.listenAssinaturas([currentUser.uid], (data) => setAssinaturas(data));
    
    const unsubCat = AdminRepository.listenCategorias((data) => {
      setCategorias(data);
    });
    
    return () => {
      unsub();
      unsubCat();
    };
  }, [currentUser]);

  const handleEdit = (ass: Assinatura) => {
    setAssinaturaToEdit(ass);
    setIsModalAssinaturaOpen(true);
  };

  const handleNew = () => {
    setAssinaturaToEdit(undefined);
    setIsModalAssinaturaOpen(true);
  };

  const handleDelete = async () => {
    if (!assinaturaToDelete || !currentUser) return;
    try {
      const repo = new AssinaturasRepository(currentUser.uid);
      await repo.deleteAssinatura(assinaturaToDelete.id);
      toast.success('Assinatura removida!');
      setAssinaturaToDelete(null);
    } catch (e) {
      toast.error('Erro ao excluir assinatura.');
    }
  };

  const formatCurrency = (val: number) => val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const { totais, assinaturasAtivas } = useMemo(() => {
    const ativas = assinaturas.filter(a => a.status === 'ativa');
    const valorAtivas = ativas.reduce((acc, curr) => acc + curr.valorBase, 0);
    const valorPausadas = assinaturas.filter(a => a.status === 'pausada').reduce((acc, curr) => acc + curr.valorBase, 0);
    return {
      totais: { ativas: valorAtivas, pausadas: valorPausadas },
      assinaturasAtivas: ativas
    }
  }, [assinaturas]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 flex items-center justify-center text-orange-500 shadow-inner">
            <i className="fa-solid fa-repeat text-xl"></i>
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Assinaturas e Fixas</h1>
            <p className="text-sm font-medium text-slate-500 mt-1">Gerencie seus contratos, boletos e despesas recorrentes.</p>
          </div>
        </div>
      </div>
      
      <ConfirmDialog
        open={Boolean(assinaturaToDelete)}
        title="Excluir Assinatura?"
        description="Isso removerá esta conta da geração automática dos próximos meses (as despesas passadas não serão apagadas)."
        confirmLabel="Excluir"
        tone="danger"
        onClose={() => setAssinaturaToDelete(null)}
        onConfirm={handleDelete}
      />

      <AssinaturaModal 
        isOpen={isModalAssinaturaOpen} 
        onClose={() => setIsModalAssinaturaOpen(false)} 
        assinaturaToEdit={assinaturaToEdit} 
      />

      <GeradorAssinaturasModal
        isOpen={isModalGeradorOpen}
        onClose={() => setIsModalGeradorOpen(false)}
        assinaturasAtivas={assinaturasAtivas}
        categorias={categorias}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         {/* Resumo */}
         <div className="bg-slate-800 rounded-3xl p-6 shadow-xl text-white md:col-span-1 flex flex-col justify-between">
           <div>
             <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">Custo Fixo Estimado</h3>
             <div className="text-4xl font-black">{formatCurrency(totais.ativas)}</div>
             <p className="text-xs font-bold text-slate-500 mt-2">Você possui {assinaturasAtivas.length} contratos ativos.</p>
           </div>
           
           <button 
             onClick={() => setIsModalGeradorOpen(true)}
             disabled={assinaturasAtivas.length === 0}
             className="mt-8 w-full bg-orange-500 hover:bg-orange-600 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-orange-500/20 transition-all flex justify-center items-center gap-2"
           >
             <i className="fa-solid fa-bolt"></i> Lançar Contas do Mês
           </button>
         </div>

         {/* Lista de Cards */}
         <div className="md:col-span-2 bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
           <div className="flex justify-between items-center mb-6">
              <h3 className="font-black text-slate-800 text-lg">Seus Contratos</h3>
              <button 
                onClick={handleNew}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl transition-colors text-sm flex items-center gap-2"
              >
                <i className="fa-solid fa-plus"></i> Nova
              </button>
           </div>
           
           {assinaturas.length === 0 ? (
             <div className="text-center py-10">
               <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300">
                 <i className="fa-solid fa-box-open text-2xl"></i>
               </div>
               <p className="font-bold text-slate-400">Nenhuma conta fixa cadastrada ainda.</p>
             </div>
           ) : (
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
               {assinaturas.map(ass => {
                 const cat = categorias.find(c => c.id === ass.categoriaId);
                 return (
                   <div key={ass.id} className={`p-5 rounded-2xl border transition-all ${ass.status === 'ativa' ? 'bg-white border-slate-100 hover:border-orange-200 hover:shadow-md' : 'bg-slate-50 border-slate-200 opacity-60'}`}>
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white ${ass.status === 'ativa' ? 'bg-orange-400 shadow-sm' : 'bg-slate-300'}`}>
                            <i className={`fa-solid ${cat?.icone || 'fa-tag'}`}></i>
                          </div>
                          <div>
                            <div className="font-black text-slate-800">{ass.descricao}</div>
                            <div className="text-[10px] font-bold text-slate-400 uppercase">Dia {ass.diaVencimento} • {ass.tipoValor === 'fixo' ? 'Fixo' : 'Variável'}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                           <button onClick={() => handleEdit(ass)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 transition-colors">
                             <i className="fa-solid fa-pen text-xs"></i>
                           </button>
                           <button onClick={() => setAssinaturaToDelete(ass)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-500 transition-colors">
                             <i className="fa-solid fa-trash text-xs"></i>
                           </button>
                        </div>
                      </div>
                      <div className="flex justify-between items-end">
                         <div className={`text-xl font-black ${ass.status === 'ativa' ? 'text-slate-800' : 'text-slate-400'}`}>
                           {formatCurrency(ass.valorBase)}
                         </div>
                         {ass.status === 'pausada' && (
                           <span className="px-2 py-1 bg-slate-200 text-slate-500 text-[10px] font-black uppercase rounded-md">Pausada</span>
                         )}
                      </div>
                   </div>
                 )
               })}
             </div>
           )}
         </div>
      </div>
    </div>
  );
};
