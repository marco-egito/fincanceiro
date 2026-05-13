import { useState, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TransactionModal } from '../components/TransactionModal';
import { TableSkeleton } from '../components/Skeletons';
import { ReceitasRepository, Receita } from '../services/db/ReceitasRepository';
import { useAuth } from '../context/AuthContext';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';
import { formatIsoDateForDisplay } from '../utils/date';
import { DEFAULT_PAGE_SIZE, PaginationCursor } from '../services/db/pagination';

const buildReceitasDateRange = (filters: FilterState) => {
  let start = 'all';
  let end = 'all';

  if (filters.month !== 'all') {
    const year = Number(filters.year);
    const monthIndex = Number(filters.month) - 1;
    const dataStart = new Date(year, monthIndex, 1);
    const dataEnd = new Date(year, monthIndex + 1, 0);

    const formatStr = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    start = formatStr(dataStart);
    end = formatStr(dataEnd);
  }

  if (filters.month === 'all' && filters.year) {
    start = `${filters.year}-01-01`;
    end = `${filters.year}-12-31`;
  }

  return { start, end };
};

const buildReceitasFilterKey = (filters: FilterState | null) => {
  if (!filters) {
    return 'pending';
  }

  return `${filters.year}:${filters.month}:${filters.users.join(',')}`;
};

export const Receitas = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [receitas, setReceitas] = useState<Receita[]>([]);
  const [categorias, setCategorias] = useState<Record<string, CategoriaConfig>>({});
  const [filters, setFilters] = useState<FilterState | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [receitaToDelete, setReceitaToDelete] = useState<Receita | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageCursors, setPageCursors] = useState<PaginationCursor[]>([null]);
  const [hasNextPage, setHasNextPage] = useState(false);

  const filterKey = buildReceitasFilterKey(filters);

  useEffect(() => {
    const unsubCat = AdminRepository.listenCategorias((cats) => {
      const catMap = cats.reduce<Record<string, CategoriaConfig>>((acc, cat) => ({ ...acc, [cat.id]: cat }), {});
      setCategorias(catMap);
    });

    return () => unsubCat();
  }, []);

  useLayoutEffect(() => {
    setPageIndex(0);
    setPageCursors([null]);
    setHasNextPage(false);
  }, [currentUser?.uid, filterKey]);

  useEffect(() => {
    if (!currentUser || !filters) {
      return;
    }

    let cancelled = false;
    const repo = new ReceitasRepository(currentUser.uid);
    const { start, end } = buildReceitasDateRange(filters);
    const users = filters.users.length ? filters.users : [currentUser.uid];
    const cursor = pageCursors[pageIndex] ?? null;

    setLoading(true);

    repo
      .getReceitasPage({
        start,
        end,
        userIds: users,
        pageSize: DEFAULT_PAGE_SIZE,
        cursor,
      })
      .then((result) => {
        if (cancelled) {
          return;
        }

        setReceitas(result.items);
        setHasNextPage(result.hasNextPage);
        setPageCursors((previous) => {
          const nextCursors = previous.slice(0, pageIndex + 1);
          if (result.hasNextPage && result.nextCursor) {
            nextCursors[pageIndex + 1] = result.nextCursor;
          }
          return nextCursors;
        });
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }

        console.error('Erro ao carregar receitas paginadas:', error);
        setReceitas([]);
        setHasNextPage(false);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser, filters, pageIndex]);

  const receitasFiltradas = receitas.filter(r => {
    if (!searchTerm) return true;
    return r.descricao.toLowerCase().includes(searchTerm.toLowerCase());
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <TransactionModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} type="receita" />
      <ConfirmDialog
        open={Boolean(receitaToDelete)}
        title="Excluir esta receita?"
        description={receitaToDelete ? `A receita "${receitaToDelete.descricao}" será removida do histórico financeiro.` : ''}
        confirmLabel="Excluir receita"
        tone="danger"
        onClose={() => setReceitaToDelete(null)}
        onConfirm={() => {
          if (!currentUser || !receitaToDelete?.id) return;
          const receitaId = receitaToDelete.id;
          setReceitaToDelete(null);
          void new ReceitasRepository(currentUser.uid)
            .deleteReceita(receitaId)
            .then(() => toast.success('Receita excluída.'))
            .catch(() => toast.error('Não foi possível excluir a receita.'));
        }}
      />

      {/* FILTROS INJETADOS NO CABEÇALHO GLOBAL (somente mês/ano/família) */}
      {document.getElementById('header-filters-portal') && createPortal(
        <div className="bg-white/15 border border-white/10 p-2 sm:p-2.5 rounded-[20px] shadow-sm w-full md:w-auto">
          <DashboardFilters onFilterChange={setFilters} />
        </div>,
        document.getElementById('header-filters-portal')!
      )}

      <section id="tour-receitas-guide" className="bg-white p-6 rounded-[28px] shadow-sm border border-slate-100 lg:p-7">
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700">
              Guia rápido das receitas
            </span>
            <h2 className="text-2xl lg:text-3xl font-black text-slate-800 mt-3">
              Registre entradas e encontre ganhos antigos sem esforço.
            </h2>
            <p className="text-sm lg:text-base text-slate-500 mt-3">
              A lógica desta tela é simples: buscar, lançar e revisar. Ela foi organizada para deixar o cadastro principal evidente e o histórico do período fácil de consultar.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 xl:max-w-3xl w-full">
            {[
              { step: '1', title: 'Busque', text: 'Encontre salário, freelance, aluguel ou qualquer ganho anterior.' },
              { step: '2', title: 'Cadastre', text: 'Use o botão principal para registrar uma nova entrada rapidamente.' },
              { step: '3', title: 'Revise', text: 'A tabela mostra o período filtrado de forma mais clara em qualquer tela.' },
            ].map((item) => (
              <article key={item.step} className="rounded-[22px] border border-slate-100 bg-slate-50 p-4">
                <div className="w-9 h-9 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-sm font-black mb-3">
                  {item.step}
                </div>
                <h3 className="text-sm font-black text-slate-800">{item.title}</h3>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* BARRA DE AÇÕES + FILTROS DE TABELA */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div id="tour-receitas-barra" className="flex-1 relative w-full md:w-auto">
           <i className="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
           <input 
              type="text" 
              placeholder="Buscar por Salário, Freelance, Aluguel..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all"
           />
        </div>
        <button 
          id="tour-receitas-nova"
          onClick={() => setIsModalOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 whitespace-nowrap text-sm w-full md:w-auto"
        >
          <i className="fa-solid fa-plus"></i>
          Nova Receita
        </button>
      </div>

      {/* TABELA DE DADOS */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <div id="tour-receitas-tabela" className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto table-responsive">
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
                {receitasFiltradas.length > 0 && (
                  receitasFiltradas.map((receita) => (
                    <tr key={receita.id} className="hover:bg-slate-50/80 transition-colors group hidden md:table-row">
                      <td className="p-4 px-6">
                        <div className="font-bold text-slate-800">{receita.descricao}</div>
                        <div className="text-xs text-slate-400 font-medium">{formatIsoDateForDisplay(receita.data)}</div>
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
                      <td className="p-4 font-black tracking-tight text-slate-800 text-right">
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
                               onClick={() => setReceitaToDelete(receita)} 
                               className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors" title="Excluir Receita"
                            >
                               <i className="fa-solid fa-trash"></i>
                            </button>
                         </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* MOBILE CARD LIST */}
            <div className="md:hidden flex flex-col pt-2">
              {receitasFiltradas.length > 0 && receitasFiltradas.map((receita) => (
                <div key={`mobile-${receita.id}`} className="p-4 border-b border-slate-100 hover:bg-slate-50 transition-colors flex flex-col gap-3">
                   <div className="flex justify-between items-start">
                     <div className="flex items-center gap-3">
                       <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center shrink-0">
                         <i className={`fa-solid ${categorias[receita.categoriaId || receita.categoria || '']?.icone || 'fa-tag'}`}></i>
                       </div>
                       <div>
                         <h4 className="font-bold text-slate-800 leading-tight">{receita.descricao}</h4>
                         <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{categorias[receita.categoriaId || receita.categoria || '']?.nome || 'Sem Categoria'}</span>
                       </div>
                     </div>
                     <div className="text-right">
                       <div className="font-black text-emerald-600">
                         +R$ {Number(receita.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                       </div>
                     </div>
                   </div>
                   <div className="flex justify-between items-center bg-slate-50 rounded-xl p-2.5 px-3">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Data</span>
                        <span className="text-xs font-bold text-slate-600">{formatIsoDateForDisplay(receita.data, {day:'numeric', month:'short'})}</span>
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Conta</span>
                        <span className="text-xs font-black text-slate-600 truncate max-w-[80px]">{receita.nomeConta || receita.conta || '-'}</span>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Situação</span>
                        {receita.recebido ? (
                          <span className="text-xs font-black text-emerald-500"><i className="fa-solid fa-check-double"></i> Recebido</span>
                        ) : (
                          <span className="text-xs font-black text-amber-500"><i className="fa-solid fa-clock"></i> Previsto</span>
                        )}
                      </div>
                   </div>
                   <div className="flex justify-end gap-2 mt-1">
                      <button className="flex-1 py-2 rounded-lg bg-blue-50 text-blue-600 font-bold text-xs"><i className="fa-solid fa-pen mr-1"></i> Editar</button>
                      <button onClick={() => setReceitaToDelete(receita)} className="w-10 flex items-center justify-center rounded-lg bg-red-50 text-red-600 font-bold"><i className="fa-solid fa-trash"></i></button>
                   </div>
                </div>
              ))}
            </div>

            {/* EMPTY STATE AMIGÁVEL PARA LEIGOS */}
            {receitasFiltradas.length === 0 && (
              <div className="p-10 md:p-16 flex flex-col items-center justify-center text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-24 h-24 sm:w-32 sm:h-32 mb-6 bg-emerald-50 rounded-full flex items-center justify-center border-4 border-white shadow-xl shadow-emerald-100">
                  <i className="fa-solid fa-hand-holding-dollar text-4xl sm:text-5xl text-emerald-400"></i>
                </div>
                {searchTerm ? (
                  <>
                    <h3 className="text-xl font-black text-slate-800 mb-2">Sem resultados</h3>
                    <p className="text-sm text-slate-500 max-w-sm">Nenhum ganho encontrado com "{searchTerm}". Tente novamente.</p>
                  </>
                ) : (
                  <>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-3 tracking-tight">E o salário ó... 💸</h3>
                    <p className="text-sm font-medium text-slate-500 max-w-sm mb-6 leading-relaxed">
                      Parece que você ainda não anotou nenhuma entrada. Registre seu salário ou ganho extra agora mesmo!
                    </p>
                    <button onClick={() => setIsModalOpen(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-8 rounded-full shadow-lg shadow-emerald-200 transition-all hover:scale-105 flex items-center gap-2">
                       <i className="fa-solid fa-plus text-lg"></i> Adicionar meu primeiro ganho
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
             <span className="text-xs font-bold text-slate-500">
               P&aacute;gina {pageIndex + 1} • Mostrando {receitasFiltradas.length} de {receitas.length} registros desta p&aacute;gina
             </span>
             <div className="flex gap-1">
                <button
                  onClick={() => setPageIndex((current) => Math.max(current - 1, 0))}
                  disabled={pageIndex === 0 || loading}
                  className={`px-3 py-1 text-xs font-bold bg-white border rounded-md shadow-sm transition-colors ${
                    pageIndex === 0 || loading
                      ? 'border-slate-200 text-slate-400 opacity-50 cursor-not-allowed'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Anterior
                </button>
                <button
                  onClick={() => {
                    if (hasNextPage) {
                      setPageIndex((current) => current + 1);
                    }
                  }}
                  disabled={!hasNextPage || loading}
                  className={`px-3 py-1 text-xs font-bold bg-white border rounded-md shadow-sm transition-colors ${
                    !hasNextPage || loading
                      ? 'border-slate-200 text-slate-400 opacity-50 cursor-not-allowed'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Pr&oacute;xima
                </button>
             </div>
          </div>
        </div>
      )}

    </div>
  );
};
