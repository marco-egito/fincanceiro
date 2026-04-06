import { useState, useEffect } from 'react';
import { TransactionModal } from '../components/TransactionModal';
import { TableSkeleton } from '../components/Skeletons';
import { ReceitasRepository, Receita } from '../services/db/ReceitasRepository';
import { useAuth } from '../context/AuthContext';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';

export const Receitas = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [receitas, setReceitas] = useState<Receita[]>([]);
  const [categorias, setCategorias] = useState<Record<string, CategoriaConfig>>({});
  const [filters, setFilters] = useState<FilterState | null>(null);
  
  useEffect(() => {
    if (!currentUser || !filters) return;
    
    setLoading(true);
    // Buscar categorias em formato de dicionário para lookup rapido
    const unsubCat = AdminRepository.listenCategorias((cats) => {
       const catMap = cats.reduce((acc, cat) => ({...acc, [cat.id]: cat}), {});
       setCategorias(catMap);
    });

    const repo = new ReceitasRepository(currentUser.uid);

    let start = 'all';
    let end = 'all';

    if (filters.month !== 'all') {
       const y = Number(filters.year);
       const m = Number(filters.month) - 1;
       const dataStart = new Date(y, m, 1);
       const dataEnd = new Date(y, m + 1, 0); // Ultimo dia

       const formatStr = (d: Date) => {
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
       }
       start = formatStr(dataStart);
       end = formatStr(dataEnd);
    }
    
    if (filters.month === 'all' && filters.year) {
       start = `${filters.year}-01-01`;
       end = `${filters.year}-12-31`;
    }

    const unsub = repo.listenReceitas(start, end, filters.users, (data) => {
       setReceitas(data);
       setLoading(false);
    });

    return () => {
      unsub();
      unsubCat();
    };
  }, [currentUser, filters]);

  const receitasFiltradas = receitas;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <TransactionModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} type="receita" />

      {/* HEADER DA TELA */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Gestão de Receitas</h1>
          <p className="text-slate-500 font-medium mt-1">Controle o que entra e projete o seu fluxo de caixa mensal.</p>
        </div>
        
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-6 py-3 rounded-xl shadow-lg shadow-emerald-500/30 transition-all flex items-center gap-2"
        >
          <i className="fa-solid fa-plus"></i>
          Nova Receita
        </button>
      </div>

      {/* BARRA DE FERRAMENTAS E FILTROS */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row gap-4 items-center justify-end">
        <div className="w-full md:w-auto">
          <DashboardFilters onFilterChange={setFilters} />
        </div>
      </div>

      {/* TABELA DE DADOS */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Descrição</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider hidden md:table-cell">Categoria</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Conta</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider text-right">Valor</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider text-right">Status</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-sm">
                {receitasFiltradas.length > 0 ? (
                  receitasFiltradas.map((receita) => (
                    <tr key={receita.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="p-4 px-6">
                        <div className="font-bold text-slate-800">{receita.descricao}</div>
                        <div className="text-xs text-slate-400 font-medium">{new Date(receita.data + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-100 text-slate-600">
                          <i className={`fa-solid ${categorias[receita.categoriaId || receita.categoria || '']?.icone || 'fa-tag'}`}></i> 
                          {categorias[receita.categoriaId || receita.categoria || '']?.nome || receita.categoria || 'Sem Categoria'}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-slate-700">{receita.nomeConta || receita.conta || '-'}</div>
                      </td>
                      <td className="p-4 font-black tracking-tight text-slate-800 flex items-center justify-end">
                        <span className="text-emerald-500 mr-1">+</span>
                        R$ {Number(receita.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="p-4 px-6 text-right">
                        {receita.recebido ? (
                           <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-600">
                             <i className="fa-solid fa-check-double"></i> Recebido
                           </span>
                        ) : (
                           <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-600">
                             <i className="fa-solid fa-clock"></i> Previsto
                           </span>
                        )}
                      </td>
                      <td className="p-4 px-6 text-right">
                         <div className="flex items-center justify-end gap-1">
                            <button className="text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 p-2 rounded-full transition-colors" title="Editar Receita">
                               <i className="fa-solid fa-pen"></i>
                            </button>
                            <button 
                               onClick={async () => {
                                  if(window.confirm('Excluir esta receita?')) {
                                     const repo = new ReceitasRepository(currentUser!.uid);
                                     await repo.deleteReceita(receita.id!);
                                  }
                               }} 
                               className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors" title="Excluir Receita"
                            >
                               <i className="fa-solid fa-trash"></i>
                            </button>
                         </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-slate-400 font-bold">
                      Nenhuma receita foi listada nesta referência.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
             <span className="text-xs font-bold text-slate-500">Mostrando {receitasFiltradas.length} registros</span>
             <div className="flex gap-1">
                <button className="px-3 py-1 text-xs font-bold bg-white border border-slate-200 text-slate-400 rounded-md shadow-sm opacity-50 cursor-not-allowed">Anterior</button>
                <button className="px-3 py-1 text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-md shadow-sm">Próxima</button>
             </div>
          </div>
        </div>
      )}

    </div>
  );
};
