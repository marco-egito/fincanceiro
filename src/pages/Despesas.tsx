import { useState, useEffect } from 'react';
import { TableSkeleton } from '../components/Skeletons';
import { DespesasRepository, Despesa } from '../services/db/DespesasRepository';
import { useAuth } from '../context/AuthContext';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';

export const Despesas = () => {
  const { currentUser } = useAuth();
  
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<FilterState | null>(null);

  // Modal States
  const [isModalDespesaOpen, setModalDespesaOpen] = useState(false);
  const [isModalFaturaOpen, setModalFaturaOpen] = useState(false);
  const [categorias, setCategorias] = useState<Record<string, CategoriaConfig>>({});
  
  useEffect(() => {
    if (!currentUser) return;
    
    const activeFilters = filters || { month: 'all', year: new Date().getFullYear().toString(), users: [currentUser.uid] };
    
    setLoading(true);
    // Buscar categorias em formato de dicionário para lookup rapido
    const unsubCat = AdminRepository.listenCategorias((cats) => {
       const catMap = cats.reduce((acc, cat) => ({...acc, [cat.id]: cat}), {});
       setCategorias(catMap);
    });

    const repo = new DespesasRepository(currentUser.uid);

    let start = 'all';
    let end = 'all';

    if (activeFilters.month !== 'all') {
       const y = Number(activeFilters.year);
       const m = Number(activeFilters.month) - 1;
       const dataStart = new Date(y, m, 1);
       const dataEnd = new Date(y, m + 1, 0); // Ultimo dia

       const formatStr = (d: Date) => {
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
       }
       start = formatStr(dataStart);
       end = formatStr(dataEnd);
    } // else, limit to year maybe? No, 'all' means all records. Or we restrict it to just year?
    // Wait, if month is 'all', does it mean ALL IN THAT YEAR? 
    // Yes! Original project treated 'Todos os Meses' + '2026' as getting all of 2026.
    
    if (activeFilters.month === 'all' && activeFilters.year) {
       start = `${activeFilters.year}-01-01`;
       end = `${activeFilters.year}-12-31`;
    }

    const unsub = repo.listenDespesas(start, end, activeFilters.users.length ? activeFilters.users : [currentUser.uid], (data) => {
       setDespesas(data);
       setLoading(false);
    });

    return () => {
      unsub();
      unsubCat();
    };
  }, [currentUser, filters]);

  const despesasFiltradas = despesas;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      
      {/* HEADER DA TELA */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Gestão de Despesas</h1>
          <p className="text-slate-500 font-medium mt-1">Acompanhe e concilie todos os seus gastos no detalhe.</p>
        </div>
        
        <div className="flex gap-2">
            <button onClick={() => setModalFaturaOpen(true)} className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-4 py-2 rounded-xl shadow-lg transition-all flex items-center gap-2">
              <i className="fa-solid fa-file-invoice-dollar"></i> Pagar Fatura
            </button>
             <button onClick={() => setModalDespesaOpen(true)} className="bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2 rounded-xl shadow-lg shadow-red-100 transition-all flex items-center gap-2">
              <i className="fa-solid fa-plus"></i> Despesa
            </button>
        </div>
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
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Conta/Cartão</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Valor</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider text-right">Situação</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-sm">
                {despesasFiltradas.length > 0 ? (
                  despesasFiltradas.map((despesa) => (
                    <tr key={despesa.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="p-4 px-6">
                        <div className="font-bold text-slate-800">{despesa.descricao}</div>
                        <div className="text-xs text-slate-400 font-medium">{new Date(despesa.data + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-100 text-slate-600">
                          <i className={`fa-solid ${categorias[despesa.categoriaId || despesa.categoria || '']?.icone || 'fa-tag'}`}></i> 
                          {categorias[despesa.categoriaId || despesa.categoria || '']?.nome || despesa.categoria || 'Sem Categoria'}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-slate-700">{despesa.formaPagamento || 'Conta/Cartão'}</div>
                        <div className="text-xs text-slate-400 font-medium lowercase">{despesa.nomeCartao || '-'}</div>
                      </td>
                      <td className="p-4 font-black tracking-tight text-slate-800">
                        R$ {Number(despesa.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="p-4 px-6 text-right">
                        {despesa.pago || despesa.status === 'pago' ? (
                           <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-600">
                             <i className="fa-solid fa-check"></i> Pago
                           </span>
                        ) : (
                           <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-600">
                             <i className="fa-solid fa-clock"></i> Pendente
                           </span>
                        )}
                      </td>
                      <td className="p-4 px-6 text-right">
                         <div className="flex items-center justify-end gap-1">
                            <button className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-full transition-colors" title="Editar Despesa">
                               <i className="fa-solid fa-pen"></i>
                            </button>
                            <button 
                               onClick={async () => {
                                  if(window.confirm('Excluir esta despesa?')) {
                                     const repo = new DespesasRepository(currentUser!.uid);
                                     await repo.deleteDespesa(despesa.id!);
                                  }
                               }} 
                               className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors" title="Excluir Despesa"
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
                      Nenhuma despesa encontrada para esta busca.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
             <span className="text-xs font-bold text-slate-500">Mostrando {despesasFiltradas.length} registros</span>
             <div className="flex gap-1">
                <button className="px-3 py-1 text-xs font-bold bg-white border border-slate-200 text-slate-400 rounded-md shadow-sm opacity-50 cursor-not-allowed">Anterior</button>
                <button className="px-3 py-1 text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-md shadow-sm">Próxima</button>
             </div>
          </div>
        </div>

      )}

      {isModalDespesaOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setModalDespesaOpen(false) }}>
            <div className="modal-content border-l-4 border-red-500">
               <div className="flex justify-between items-center mb-6">
                 <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><i className="fas fa-arrow-up-right-dots text-red-500"></i> Nova Despesa</h3>
                 <button onClick={() => setModalDespesaOpen(false)} className="text-gray-400 hover:text-gray-600"><i className="fas fa-times text-xl"></i></button>
               </div>
               <div className="text-slate-400 italic">Formulário de Despesa...</div>
            </div>
         </div>
      )}

      {isModalFaturaOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setModalFaturaOpen(false) }}>
            <div className="modal-content border-l-4 border-slate-800">
               <div className="flex justify-between items-center mb-6">
                 <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><i className="fas fa-file-invoice-dollar text-slate-800"></i> Pagar Fatura</h3>
                 <button onClick={() => setModalFaturaOpen(false)} className="text-gray-400 hover:text-gray-600"><i className="fas fa-times text-xl"></i></button>
               </div>
               <div className="text-slate-400 italic">Formulário de Fatura...</div>
            </div>
         </div>
      )}

    </div>
  );
};
