import { useState, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TableSkeleton } from '../components/Skeletons';
import { TransactionModal } from '../components/TransactionModal';
import { PagarFaturaModal } from '../components/despesas/PagarFaturaModal';
import { DespesasRepository, Despesa } from '../services/db/DespesasRepository';
import { useAuth } from '../context/AuthContext';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';
import { ConciliacaoFatura } from '../components/ConciliacaoFatura';
import { formatIsoDateForDisplay } from '../utils/date';
import { DEFAULT_PAGE_SIZE, PaginationCursor } from '../services/db/pagination';
import { ConfigRepository } from '../services/db/ConfigRepository';
import { analisarRecibo } from '../utils/geminiAI';

const buildDespesasDateRange = (filters: FilterState) => {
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

const buildDespesasFilterKey = (filters: FilterState | null, fallbackUserId?: string) => {
  if (!filters) {
    return `fallback:${fallbackUserId ?? 'anon'}`;
  }

  return `${filters.year}:${filters.month}:${filters.users.join(',')}`;
};

export const Despesas = () => {
  const { currentUser } = useAuth();
  
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<FilterState | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [despesaToDelete, setDespesaToDelete] = useState<Despesa | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageCursors, setPageCursors] = useState<PaginationCursor[]>([null]);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [config, setConfig] = useState<any>(null);
  const [preFilledData, setPreFilledData] = useState<any>(null);

  // Modal States
  const [isModalDespesaOpen, setModalDespesaOpen] = useState(false);
  const [isModalFaturaOpen, setModalFaturaOpen] = useState(false);
  const [isModalConciliarOpen, setModalConciliarOpen] = useState(false);
  const [categorias, setCategorias] = useState<Record<string, CategoriaConfig>>({});
  const filterKey = buildDespesasFilterKey(filters, currentUser?.uid);
  
  useEffect(() => {
    const unsubCat = AdminRepository.listenCategorias((cats) => {
      const catMap = cats.reduce<Record<string, CategoriaConfig>>((acc, cat) => ({ ...acc, [cat.id]: cat }), {});
      setCategorias(catMap);
    });

    return () => unsubCat();
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const configRepo = new ConfigRepository(currentUser.uid);
    return configRepo.listenConfig((data) => {
      setConfig(data);
    });
  }, [currentUser]);

  const handleOcrFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!config?.geminiApiKey) {
      toast.error('Chave de API do Gemini não configurada! Adicione a chave nas Configurações (Ajustes).');
      return;
    }

    const toastId = toast.loading('Analisando recibo com Inteligência Artificial...');

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const dataUrl = e.target?.result as string;
        if (!dataUrl) {
          toast.error('Erro ao ler a imagem.', { id: toastId });
          return;
        }

        const base64Data = dataUrl.split(',')[1];
        const mimeType = file.type;

        const ocrResult = await analisarRecibo(base64Data, mimeType, config.geminiApiKey!);

        let matchedCatId = '';
        if (ocrResult.categoriaSugerida) {
          const matchedCat = Object.values(categorias).find(c =>
            c.nome.toLowerCase().includes(ocrResult.categoriaSugerida.toLowerCase()) ||
            ocrResult.categoriaSugerida.toLowerCase().includes(c.nome.toLowerCase())
          );
          if (matchedCat) {
            matchedCatId = matchedCat.id;
          }
        }

        setPreFilledData({
          descricao: ocrResult.descricao,
          valor: String(ocrResult.valor),
          data: ocrResult.data,
          categoriaId: matchedCatId
        });

        setModalDespesaOpen(true);
        toast.success('Recibo processado! Complete a despesa.', { id: toastId });
      };

      reader.readAsDataURL(file);
    } catch (err) {
      console.error('Erro ao processar recibo:', err);
      toast.error('Erro ao processar recibo. Tente novamente com uma foto melhor.', { id: toastId });
    }

    event.target.value = '';
  };

  useLayoutEffect(() => {
    setPageIndex(0);
    setPageCursors([null]);
    setHasNextPage(false);
  }, [currentUser?.uid, filterKey]);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    let cancelled = false;
    const activeFilters = filters || { month: 'all', year: new Date().getFullYear().toString(), users: [currentUser.uid] };
    const repo = new DespesasRepository(currentUser.uid);
    const { start, end } = buildDespesasDateRange(activeFilters);
    const users = activeFilters.users.length ? activeFilters.users : [currentUser.uid];
    const cursor = pageCursors[pageIndex] ?? null;

    setLoading(true);

    repo
      .getDespesasPage({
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

        setDespesas(result.items);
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

        console.error('Erro ao carregar despesas paginadas:', error);
        setDespesas([]);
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
  }, [currentUser, filters, pageIndex, refreshNonce]);

  const despesasFiltradas = despesas.filter(d => {
    if (!searchTerm) return true;
    return d.descricao.toLowerCase().includes(searchTerm.toLowerCase());
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <ConfirmDialog
        open={Boolean(despesaToDelete)}
        title="Excluir esta despesa?"
        description={despesaToDelete ? `A despesa "${despesaToDelete.descricao}" será removida do histórico financeiro.` : ''}
        confirmLabel="Excluir despesa"
        tone="danger"
        onClose={() => setDespesaToDelete(null)}
        onConfirm={() => {
          if (!currentUser || !despesaToDelete?.id) return;
          const despesaId = despesaToDelete.id;
          setDespesaToDelete(null);
          void new DespesasRepository(currentUser.uid)
            .deleteDespesa(despesaId)
            .then(() => toast.success('Despesa excluída.'))
            .catch(() => toast.error('Não foi possível excluir a despesa.'));
        }}
      />
      
      {/* FILTROS INJETADOS NO CABEÇALHO GLOBAL (somente mês/ano/família) */}
      {document.getElementById('header-filters-portal') && createPortal(
        <div className="bg-white/15 border border-white/10 p-2 sm:p-2.5 rounded-[20px] shadow-sm w-full md:w-auto">
          <DashboardFilters onFilterChange={setFilters} />
        </div>,
        document.getElementById('header-filters-portal')!
      )}

      {/* BARRA DE AÇÕES + FILTROS DE TABELA */}
      <div id="tour-despesas-actions" className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div id="tour-despesas-busca" className="flex-1 relative w-full md:w-auto">
           <i className="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
           <input 
              type="text" 
              placeholder="Buscar por iFood, Uber, Mercado..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
           />
        </div>
        <div className="flex gap-2 w-full md:w-auto shrink-0 flex-wrap justify-end">
           <label id="tour-despesa-ia" className="flex-1 md:flex-none justify-center bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-2 whitespace-nowrap text-sm cursor-pointer">
             <i className="fa-solid fa-brain"></i> Ler Recibo (IA)
             <input type="file" accept="image/*" className="hidden" onChange={handleOcrFileChange} />
           </label>
           <button id="tour-despesa-pdf" onClick={() => setModalConciliarOpen(true)} className="flex-1 md:flex-none justify-center bg-purple-100 hover:bg-purple-200 text-purple-700 font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-2 whitespace-nowrap text-sm">
             <i className="fa-solid fa-file-pdf"></i> Fatura PDF
           </button>
           <button id="tour-despesa-pagar-fatura" onClick={() => setModalFaturaOpen(true)} className="flex-1 md:flex-none justify-center bg-slate-800 hover:bg-slate-900 text-white font-bold px-4 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-2 whitespace-nowrap text-sm">
             <i className="fa-solid fa-file-invoice-dollar"></i> Pagar Fatura
           </button>
           <button id="tour-despesa-nova" onClick={() => setModalDespesaOpen(true)} className="flex-1 md:flex-none justify-center bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-red-100 transition-all flex items-center gap-2 whitespace-nowrap text-sm">
             <i className="fa-solid fa-plus"></i> Despesa
           </button>
        </div>
      </div>

      {/* TABELA DE DADOS */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead id="tour-despesas-table">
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
                {despesasFiltradas.length > 0 && (
                  despesasFiltradas.map((despesa) => (
                    <tr key={despesa.id} className="hover:bg-slate-50/80 transition-colors group hidden md:table-row">
                      <td className="p-4 px-6">
                        <div className="font-bold text-slate-800">{despesa.descricao}</div>
                        <div className="text-xs text-slate-400 font-medium">{formatIsoDateForDisplay(despesa.data)}</div>
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-100 text-slate-600">
                          <i className={`fa-solid ${categorias[despesa.categoriaId || despesa.categoria || '']?.icone || 'fa-tag'}`}></i> 
                          {categorias[despesa.categoriaId || despesa.categoria || '']?.nome || despesa.categoria || 'Sem Categoria'}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-slate-700">{despesa.formaPagamento || 'Conta'}</div>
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
                               onClick={() => setDespesaToDelete(despesa)} 
                               className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors" title="Excluir Despesa"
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
              {despesasFiltradas.length > 0 && despesasFiltradas.map((despesa) => (
                <div key={`mobile-${despesa.id}`} className="p-4 border-b border-slate-100 hover:bg-slate-50 transition-colors flex flex-col gap-3">
                   <div className="flex justify-between items-start">
                     <div className="flex items-center gap-3">
                       <div className="w-10 h-10 rounded-full bg-red-50 text-red-500 flex items-center justify-center shrink-0">
                         <i className={`fa-solid ${categorias[despesa.categoriaId || despesa.categoria || '']?.icone || 'fa-tag'}`}></i>
                       </div>
                       <div>
                         <h4 className="font-bold text-slate-800 leading-tight">{despesa.descricao}</h4>
                         <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{categorias[despesa.categoriaId || despesa.categoria || '']?.nome || 'Sem Categoria'}</span>
                       </div>
                     </div>
                     <div className="text-right">
                       <div className="font-black text-slate-800">
                         R$ {Number(despesa.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                       </div>
                     </div>
                   </div>
                   <div className="flex justify-between items-center bg-slate-50 rounded-xl p-2.5 px-3">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Vencimento</span>
                        <span className="text-xs font-bold text-slate-600">{formatIsoDateForDisplay(despesa.data, {day:'numeric', month:'short'})}</span>
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pagamento</span>
                        <span className="text-xs font-black text-slate-600 truncate max-w-[80px]">{despesa.formaPagamento === 'cartao_credito' ? 'Cartão' : 'Pix/Conta'}</span>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Situação</span>
                        {despesa.pago || despesa.status === 'pago' ? (
                          <span className="text-xs font-black text-emerald-500"><i className="fa-solid fa-check"></i> Pago</span>
                        ) : (
                          <span className="text-xs font-black text-amber-500"><i className="fa-solid fa-clock"></i> Pendente</span>
                        )}
                      </div>
                   </div>
                   <div className="flex justify-end gap-2 mt-1">
                      <button className="flex-1 py-2 rounded-lg bg-blue-50 text-blue-600 font-bold text-xs"><i className="fa-solid fa-pen mr-1"></i> Editar</button>
                      <button onClick={() => setDespesaToDelete(despesa)} className="w-10 flex items-center justify-center rounded-lg bg-red-50 text-red-600 font-bold"><i className="fa-solid fa-trash"></i></button>
                   </div>
                </div>
              ))}
            </div>

            {/* EMPTY STATE AMIGÁVEL PARA LEIGOS */}
            {despesasFiltradas.length === 0 && (
              <div className="p-10 md:p-16 flex flex-col items-center justify-center text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-24 h-24 sm:w-32 sm:h-32 mb-6 bg-red-50 rounded-full flex items-center justify-center border-4 border-white shadow-xl shadow-red-100">
                  <i className="fa-solid fa-mug-hot text-4xl sm:text-5xl text-red-400 transform -rotate-12"></i>
                </div>
                {searchTerm ? (
                  <>
                    <h3 className="text-xl font-black text-slate-800 mb-2">Nada encontrado</h3>
                    <p className="text-sm text-slate-500 max-w-sm">Não achamos nenhum gasto com "{searchTerm}". Tente buscar por outra palavra.</p>
                  </>
                ) : (
                  <>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-3 tracking-tight">Nenhuma despesa por aqui!</h3>
                    <p className="text-sm font-medium text-slate-500 max-w-sm mb-6 leading-relaxed">
                      Sua lista de gastos está vazia. Que tal anotar aquele cafézinho que você tomou hoje de manhã?
                    </p>
                    <button onClick={() => setModalDespesaOpen(true)} className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-8 rounded-full shadow-lg shadow-red-200 transition-all hover:scale-105 flex items-center gap-2">
                       <i className="fa-solid fa-plus text-lg"></i> Anotar meu primeiro gasto
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
             <span className="text-xs font-bold text-slate-500">
               P&aacute;gina {pageIndex + 1} • Mostrando {despesasFiltradas.length} de {despesas.length} registros desta p&aacute;gina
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

      <TransactionModal 
        isOpen={isModalDespesaOpen} 
        onClose={() => {
          setModalDespesaOpen(false);
          setPreFilledData(null);
        }} 
        type="despesa" 
        preFilledData={preFilledData}
      />
      <PagarFaturaModal isOpen={isModalFaturaOpen} onClose={() => setModalFaturaOpen(false)} />

      <ConciliacaoFatura
        isOpen={isModalConciliarOpen}
        onClose={() => setModalConciliarOpen(false)}
        onImportComplete={() => {
          setRefreshNonce((current) => current + 1);
        }}
      />

    </div>
  );
};
