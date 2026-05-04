import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { EmptyState } from '../components/EmptyState';
import { StudyStatCard } from '../components/StudyStatCard';
import { ReadingItemsRepository } from '../services/db/ReadingItemsRepository';
import { ReadingItem } from '../types/study';
import { calculateReadingProgress, formatDateBR } from '../utils/studyCalculators';

const INITIAL_FORM = {
  id: '',
  titulo: '',
  autor: '',
  paginaInicial: 1,
  paginaFinal: 1,
  paginaAtual: 1,
  dataInicio: new Date().toISOString().slice(0, 10),
  prazo: '',
  metaDiariaPaginas: 20,
  observacoes: '',
  status: 'em_andamento' as ReadingItem['status'],
};

const Leitura = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | ReadingItem['status']>('todos');
  const [items, setItems] = useState<ReadingItem[]>([]);
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (!currentUser) return;

    setLoading(true);
    const repo = new ReadingItemsRepository(currentUser.uid);
    return repo.listenReadingItems([currentUser.uid], (data) => {
      setItems(data);
      setLoading(false);
    });
  }, [currentUser]);

  const visibleItems = items.filter((item) => {
    const matchesSearch = !searchTerm
      ? true
      : `${item.titulo} ${item.autor || ''} ${item.observacoes || ''}`.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'todos' ? true : item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeCount = items.filter((item) => item.status === 'em_andamento').length;
  const completedCount = items.filter((item) => item.status === 'concluido').length;
  const totalPagesRead = items.reduce((acc, item) => acc + calculateReadingProgress(item).pagesRead, 0);
  const averageProgress = items.length
    ? Math.round((items.reduce((acc, item) => acc + calculateReadingProgress(item).progressPercent, 0) / items.length) * 100)
    : 0;

  const resetForm = () => setForm(INITIAL_FORM);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!form.titulo.trim()) {
      toast.error('Informe o título da leitura.');
      return;
    }

    if (form.paginaAtual < form.paginaInicial || form.paginaAtual > form.paginaFinal) {
      toast.error('A página atual precisa ficar entre a inicial e a final.');
      return;
    }

    const repo = new ReadingItemsRepository(currentUser.uid);
    const payload = {
      titulo: form.titulo.trim(),
      autor: form.autor.trim(),
      paginaInicial: Number(form.paginaInicial),
      paginaFinal: Number(form.paginaFinal),
      paginaAtual: Number(form.paginaAtual),
      dataInicio: form.dataInicio,
      prazo: form.prazo,
      metaDiariaPaginas: Number(form.metaDiariaPaginas),
      observacoes: form.observacoes.trim(),
      status: form.status,
    };

    try {
      if (form.id) {
        await repo.updateReadingItem(form.id, payload);
        toast.success('Leitura atualizada.');
      } else {
        await repo.addReadingItem(payload);
        toast.success('Leitura cadastrada.');
      }
      resetForm();
    } catch {
      toast.error('Não foi possível salvar a leitura.');
    }
  };

  const handleEdit = (item: ReadingItem) => {
    setForm({
      id: item.id || '',
      titulo: item.titulo,
      autor: item.autor || '',
      paginaInicial: item.paginaInicial,
      paginaFinal: item.paginaFinal,
      paginaAtual: item.paginaAtual,
      dataInicio: item.dataInicio || '',
      prazo: item.prazo || '',
      metaDiariaPaginas: item.metaDiariaPaginas || 0,
      observacoes: item.observacoes || '',
      status: item.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (item: ReadingItem) => {
    if (!currentUser || !item.id) return;
    if (!window.confirm('Excluir esta leitura?')) return;

    try {
      const repo = new ReadingItemsRepository(currentUser.uid);
      await repo.deleteReadingItem(item.id);
      toast.success('Leitura excluída.');
    } catch {
      toast.error('Não foi possível excluir a leitura.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <StudyStatCard
          title="Leituras ativas"
          value={`${activeCount}`}
          helper="Itens em andamento no momento."
          icon="fa-book-open"
          iconColor="text-emerald-600"
          iconRing="ring-emerald-100/70"
          iconBg="bg-emerald-50"
        />
        <StudyStatCard
          title="Concluídas"
          value={`${completedCount}`}
          helper="Livros ou materiais finalizados."
          icon="fa-book-bookmark"
          iconColor="text-blue-600"
          iconRing="ring-blue-100/70"
          iconBg="bg-blue-50"
        />
        <StudyStatCard
          title="Páginas lidas"
          value={`${totalPagesRead}`}
          helper="Soma de avanço em todos os itens cadastrados."
          icon="fa-file-lines"
          iconColor="text-amber-600"
          iconRing="ring-amber-100/70"
          iconBg="bg-amber-50"
        />
        <StudyStatCard
          title="Avanço médio"
          value={`${averageProgress}%`}
          helper="Progresso médio consolidado das leituras."
          icon="fa-chart-pie"
          iconColor="text-violet-600"
          iconRing="ring-violet-100/70"
          iconBg="bg-violet-50"
        />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[1.05fr_1fr] gap-6">
        <form onSubmit={handleSubmit} className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-lg font-black text-slate-800">{form.id ? 'Editar leitura' : 'Nova leitura'}</h3>
              <p className="text-sm text-slate-500">Acompanhe páginas, prazo e ritmo necessário de leitura.</p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-colors"
            >
              Limpar
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-2 md:col-span-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Título</span>
              <input
                type="text"
                value={form.titulo}
                onChange={(e) => setForm((current) => ({ ...current, titulo: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                placeholder="Exemplo: Terapia Cognitiva para Ansiedade"
                required
              />
            </label>

            <label className="space-y-2 md:col-span-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Autor</span>
              <input
                type="text"
                value={form.autor}
                onChange={(e) => setForm((current) => ({ ...current, autor: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                placeholder="Autor ou referência"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Página inicial</span>
              <input
                type="number"
                min={1}
                value={form.paginaInicial}
                onChange={(e) => setForm((current) => ({ ...current, paginaInicial: Number(e.target.value) }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Página final</span>
              <input
                type="number"
                min={1}
                value={form.paginaFinal}
                onChange={(e) => setForm((current) => ({ ...current, paginaFinal: Number(e.target.value) }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Página atual</span>
              <input
                type="number"
                min={1}
                value={form.paginaAtual}
                onChange={(e) => setForm((current) => ({ ...current, paginaAtual: Number(e.target.value) }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm((current) => ({ ...current, status: e.target.value as ReadingItem['status'] }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              >
                <option value="em_andamento">Em andamento</option>
                <option value="concluido">Concluído</option>
                <option value="pausado">Pausado</option>
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Data de início</span>
              <input
                type="date"
                value={form.dataInicio}
                onChange={(e) => setForm((current) => ({ ...current, dataInicio: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Prazo</span>
              <input
                type="date"
                value={form.prazo}
                onChange={(e) => setForm((current) => ({ ...current, prazo: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2 md:col-span-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Meta diária de páginas</span>
              <input
                type="number"
                min={0}
                value={form.metaDiariaPaginas}
                onChange={(e) => setForm((current) => ({ ...current, metaDiariaPaginas: Number(e.target.value) }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2 md:col-span-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Observações</span>
              <textarea
                rows={4}
                value={form.observacoes}
                onChange={(e) => setForm((current) => ({ ...current, observacoes: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400 resize-none"
                placeholder="Notas, capítulos em andamento, marcações importantes..."
              />
            </label>
          </div>

          <div className="mt-5 flex justify-end">
            <button className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-5 py-3 rounded-2xl shadow-lg shadow-emerald-600/20 transition-all">
              {form.id ? 'Salvar alterações' : 'Cadastrar leitura'}
            </button>
          </div>
        </form>

        <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
          <div className="mb-4">
            <h3 className="text-lg font-black text-slate-800">Filtros da biblioteca</h3>
            <p className="text-sm text-slate-500">Busque por título, autor ou refine por status.</p>
          </div>

          <div className="relative mb-4">
            <i className="fa-solid fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
            <input
              type="text"
              placeholder="Exemplo: ética, beck, terapia..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-blue-400"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { value: 'todos', label: 'Todos' },
              { value: 'em_andamento', label: 'Ativos' },
              { value: 'concluido', label: 'Concluídos' },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setStatusFilter(item.value as typeof statusFilter)}
                className={`px-3 py-2 rounded-xl text-sm font-black transition-colors ${
                  statusFilter === item.value
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {visibleItems.slice(0, 10).map((item) => {
              const progress = calculateReadingProgress(item);
              return (
                <div key={item.id} className="border border-slate-100 rounded-2xl p-4">
                  <div className="flex justify-between items-start gap-4 mb-2">
                    <div className="min-w-0">
                      <h4 className="font-black text-slate-800 truncate">{item.titulo}</h4>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
                        {item.autor || 'Autor não informado'}
                      </p>
                    </div>
                    <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full shrink-0">
                      {Math.round(progress.progressPercent * 100)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden mb-3">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.round(progress.progressPercent * 100)}%` }}></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-bold text-slate-500">
                    <div>Atual: pág. {item.paginaAtual}</div>
                    <div>Saldo: {progress.remainingPages}</div>
                    <div>Prazo: {formatDateBR(item.prazo)}</div>
                    <div>Pág/dia: {progress.pagesPerDayNeeded}</div>
                  </div>
                </div>
              );
            })}
            {!loading && visibleItems.length === 0 && (
              <p className="text-sm font-bold text-slate-400">Nenhuma leitura encontrada com os filtros atuais.</p>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="bg-white rounded-[24px] border border-slate-100 p-6 h-60 animate-pulse"></div>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon="fa-book-open-reader"
          title="Sua biblioteca ainda está vazia"
          description="Cadastre livros, apostilas ou artigos e acompanhe avanço, saldo de páginas e ritmo diário necessário para cumprir o prazo."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {visibleItems.map((item) => {
            const progress = calculateReadingProgress(item);
            return (
              <div key={item.id} className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="min-w-0">
                    <h3 className="text-lg font-black text-slate-800 truncate">{item.titulo}</h3>
                    <p className="text-sm text-slate-500 truncate">{item.autor || 'Autor não informado'}</p>
                  </div>
                  <span
                    className={`text-xs font-black px-3 py-1 rounded-full shrink-0 ${
                      item.status === 'concluido'
                        ? 'bg-emerald-50 text-emerald-600'
                        : item.status === 'pausado'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-blue-50 text-blue-600'
                    }`}
                  >
                    {item.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden mb-4">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.round(progress.progressPercent * 100)}%` }}></div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  <div className="bg-slate-50 rounded-2xl p-3">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Progresso</div>
                    <div className="text-lg font-black text-slate-800 mt-1">{Math.round(progress.progressPercent * 100)}%</div>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-3">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Saldo</div>
                    <div className="text-lg font-black text-slate-800 mt-1">{progress.remainingPages}</div>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-3">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Atual</div>
                    <div className="text-lg font-black text-slate-800 mt-1">{item.paginaAtual}</div>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-3">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Pág/dia</div>
                    <div className="text-lg font-black text-slate-800 mt-1">{progress.pagesPerDayNeeded}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-500 mb-5">
                  <div>
                    <span className="font-black text-slate-700">Início:</span> {formatDateBR(item.dataInicio)}
                  </div>
                  <div>
                    <span className="font-black text-slate-700">Prazo:</span> {formatDateBR(item.prazo)}
                  </div>
                </div>

                {item.observacoes && (
                  <div className="bg-slate-50 rounded-2xl p-4 text-sm text-slate-500 mb-5">{item.observacoes}</div>
                )}

                <div className="flex gap-2">
                  <button onClick={() => handleEdit(item)} className="flex-1 py-3 rounded-2xl bg-blue-50 text-blue-600 font-black text-sm">
                    <i className="fa-solid fa-pen mr-2"></i> Editar
                  </button>
                  <button onClick={() => handleDelete(item)} className="w-12 rounded-2xl bg-red-50 text-red-600 font-black">
                    <i className="fa-solid fa-trash"></i>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Leitura;
