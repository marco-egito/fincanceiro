import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';
import { StudyStatCard } from '../components/StudyStatCard';
import { EmptyState } from '../components/EmptyState';
import { StudySessionsRepository } from '../services/db/StudySessionsRepository';
import { StudySubjectsRepository } from '../services/db/StudySubjectsRepository';
import { StudySettingsRepository } from '../services/db/StudySettingsRepository';
import { DEFAULT_REVIEW_INTERVALS, StudySession, StudySettings, StudySubject } from '../types/study';
import { calculateAccuracyRate, filterSessionsByPeriod, formatDateBR, formatMinutes, generateReviewDates } from '../utils/studyCalculators';

const INITIAL_FORM = {
  id: '',
  subjectId: '',
  dataSessao: new Date().toISOString().slice(0, 10),
  horaInicio: '08:00',
  duracaoMinutos: 60,
  observacoes: '',
  exerciciosResolvidos: 0,
  acertos: 0,
};

const Agenda = () => {
  const { currentUser } = useAuth();
  const [filters, setFilters] = useState<FilterState | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjects, setSubjects] = useState<StudySubject[]>([]);
  const [settings, setSettings] = useState<StudySettings | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (!currentUser || !filters) return;

    setLoading(true);
    const sessionsRepo = new StudySessionsRepository(currentUser.uid);
    const subjectsRepo = new StudySubjectsRepository(currentUser.uid);
    const settingsRepo = new StudySettingsRepository(currentUser.uid);

    const unsubSettings = settingsRepo.listenSettings((config) => setSettings(config));
    const unsubSubjects = subjectsRepo.listenSubjects(filters.users, (data) => setSubjects(data));
    const unsubSessions = sessionsRepo.listenSessions(filters.users, (data) => {
      setSessions(data);
      setLoading(false);
    });

    return () => {
      unsubSettings();
      unsubSubjects();
      unsubSessions();
    };
  }, [currentUser, filters]);

  const subjectLabelMap = Object.fromEntries(subjects.map((item) => [item.id || '', item.nome]));
  const filteredSessions = filters ? filterSessionsByPeriod(sessions, filters.year, filters.month) : [];
  const visibleSessions = filteredSessions.filter((session) => {
    if (!searchTerm) return true;
    const target = `${subjectLabelMap[session.subjectId] || ''} ${session.observacoes || ''}`.toLowerCase();
    return target.includes(searchTerm.toLowerCase());
  });

  const totalMinutes = filteredSessions.reduce((acc, item) => acc + item.duracaoMinutos, 0);
  const totalExercises = filteredSessions.reduce((acc, item) => acc + item.exerciciosResolvidos, 0);
  const totalCorrect = filteredSessions.reduce((acc, item) => acc + item.acertos, 0);
  const accuracyRate = Math.round(calculateAccuracyRate(totalExercises, totalCorrect) * 100);

  const resetForm = () => setForm(INITIAL_FORM);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!form.subjectId) {
      toast.error('Selecione a matéria da sessão.');
      return;
    }

    if (form.acertos > form.exerciciosResolvidos) {
      toast.error('Acertos não podem ser maiores que exercícios resolvidos.');
      return;
    }

    const repo = new StudySessionsRepository(currentUser.uid);
    const payload = {
      subjectId: form.subjectId,
      dataSessao: form.dataSessao,
      horaInicio: form.horaInicio,
      duracaoMinutos: Number(form.duracaoMinutos),
      observacoes: form.observacoes.trim(),
      exerciciosResolvidos: Number(form.exerciciosResolvidos),
      acertos: Number(form.acertos),
      datasRevisao: generateReviewDates(form.dataSessao, settings?.reviewIntervalsDays || DEFAULT_REVIEW_INTERVALS),
      source: 'manual' as const,
    };

    try {
      if (form.id) {
        await repo.updateSession(form.id, payload);
        toast.success('Sessão atualizada com sucesso.');
      } else {
        await repo.addSession(payload);
        toast.success('Sessão registrada com sucesso.');
      }
      resetForm();
    } catch {
      toast.error('Não foi possível salvar a sessão.');
    }
  };

  const handleEdit = (session: StudySession) => {
    setForm({
      id: session.id || '',
      subjectId: session.subjectId,
      dataSessao: session.dataSessao,
      horaInicio: session.horaInicio || '',
      duracaoMinutos: session.duracaoMinutos,
      observacoes: session.observacoes || '',
      exerciciosResolvidos: session.exerciciosResolvidos,
      acertos: session.acertos,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (session: StudySession) => {
    if (!currentUser || !session.id) return;
    if (!window.confirm('Excluir esta sessão de estudo?')) return;

    try {
      const repo = new StudySessionsRepository(currentUser.uid);
      await repo.deleteSession(session.id);
      toast.success('Sessão excluída.');
    } catch {
      toast.error('Não foi possível excluir a sessão.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      {document.getElementById('header-filters-portal') &&
        createPortal(
          <div className="bg-white/15 border border-white/10 p-2 sm:p-2.5 rounded-[20px] shadow-sm w-full md:w-auto">
            <DashboardFilters onFilterChange={setFilters} />
          </div>,
          document.getElementById('header-filters-portal')!
        )}

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <StudyStatCard
          title="Tempo no período"
          value={formatMinutes(totalMinutes)}
          helper="Carga total registrada na agenda filtrada."
          icon="fa-clock"
          iconColor="text-blue-600"
          iconRing="ring-blue-100/70"
          iconBg="bg-blue-50"
        />
        <StudyStatCard
          title="Sessões"
          value={`${filteredSessions.length}`}
          helper="Entradas encontradas com os filtros atuais."
          icon="fa-list-check"
          iconColor="text-emerald-600"
          iconRing="ring-emerald-100/70"
          iconBg="bg-emerald-50"
        />
        <StudyStatCard
          title="Exercícios"
          value={`${totalExercises}`}
          helper="Quantidade total de exercícios registrados."
          icon="fa-pen-ruler"
          iconColor="text-amber-600"
          iconRing="ring-amber-100/70"
          iconBg="bg-amber-50"
        />
        <StudyStatCard
          title="Acerto médio"
          value={`${accuracyRate}%`}
          helper="Razão entre acertos e exercícios resolvidos."
          icon="fa-bullseye"
          iconColor="text-violet-600"
          iconRing="ring-violet-100/70"
          iconBg="bg-violet-50"
        />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
        <form onSubmit={handleSubmit} className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-lg font-black text-slate-800">{form.id ? 'Editar sessão' : 'Nova sessão'}</h3>
              <p className="text-sm text-slate-500">Registre tempo, exercícios, acertos e observações.</p>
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
            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Matéria</span>
              <select
                value={form.subjectId}
                onChange={(e) => setForm((current) => ({ ...current, subjectId: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                required
              >
                <option value="">Selecione uma matéria</option>
                {subjects
                  .filter((item) => item.ativo)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nome}
                    </option>
                  ))}
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Data</span>
              <input
                type="date"
                value={form.dataSessao}
                onChange={(e) => setForm((current) => ({ ...current, dataSessao: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                required
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Hora de início</span>
              <input
                type="time"
                value={form.horaInicio}
                onChange={(e) => setForm((current) => ({ ...current, horaInicio: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Duração em minutos</span>
              <input
                type="number"
                min={1}
                value={form.duracaoMinutos}
                onChange={(e) => setForm((current) => ({ ...current, duracaoMinutos: Number(e.target.value) }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                required
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Exercícios resolvidos</span>
              <input
                type="number"
                min={0}
                value={form.exerciciosResolvidos}
                onChange={(e) =>
                  setForm((current) => ({ ...current, exerciciosResolvidos: Number(e.target.value) }))
                }
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Acertos</span>
              <input
                type="number"
                min={0}
                value={form.acertos}
                onChange={(e) => setForm((current) => ({ ...current, acertos: Number(e.target.value) }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2 md:col-span-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Observações</span>
              <textarea
                value={form.observacoes}
                onChange={(e) => setForm((current) => ({ ...current, observacoes: e.target.value }))}
                rows={4}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400 resize-none"
                placeholder="Exemplo: módulo 3, leitura guiada, revisão de resumo..."
              />
            </label>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-400 font-bold">
              Revisões automáticas: {(settings?.reviewIntervalsDays || DEFAULT_REVIEW_INTERVALS).join(', ')} dias
            </div>
            <button className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-5 py-3 rounded-2xl shadow-lg shadow-emerald-600/20 transition-all">
              {form.id ? 'Salvar alterações' : 'Registrar sessão'}
            </button>
          </div>
        </form>

        <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-lg font-black text-slate-800">Histórico da agenda</h3>
              <p className="text-sm text-slate-500">Busque rapidamente sessões já lançadas.</p>
            </div>
          </div>

          <div className="relative mb-4">
            <i className="fa-solid fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
            <input
              type="text"
              placeholder="Buscar por matéria ou observação..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-blue-400"
            />
          </div>

          <div className="space-y-3 max-h-[530px] overflow-y-auto pr-1">
            {visibleSessions.slice(0, 10).map((session) => (
              <div key={session.id} className="border border-slate-100 rounded-2xl p-4">
                <div className="flex justify-between items-start gap-4">
                  <div className="min-w-0">
                    <h4 className="font-black text-slate-800 truncate">{subjectLabelMap[session.subjectId] || 'Matéria removida'}</h4>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {formatDateBR(session.dataSessao)} {session.horaInicio ? `• ${session.horaInicio}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-slate-800">{formatMinutes(session.duracaoMinutos)}</div>
                    <div className="text-xs font-bold text-slate-400">
                      {session.acertos}/{session.exerciciosResolvidos} acertos
                    </div>
                  </div>
                </div>
                {session.observacoes && <p className="text-sm text-slate-500 mt-3">{session.observacoes}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {session.datasRevisao.slice(0, 3).map((date) => (
                    <span key={date} className="px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-50 text-blue-600">
                      {formatDateBR(date)}
                    </span>
                  ))}
                  {session.datasRevisao.length > 3 && (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 text-slate-500">
                      +{session.datasRevisao.length - 3} revisões
                    </span>
                  )}
                </div>
              </div>
            ))}

            {!loading && visibleSessions.length === 0 && (
              <p className="text-sm font-bold text-slate-400">Nenhuma sessão encontrada com os filtros atuais.</p>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="bg-white rounded-[24px] border border-slate-100 p-6 h-60 animate-pulse"></div>
      ) : visibleSessions.length === 0 ? (
        <EmptyState
          icon="fa-calendar-plus"
          title="Ainda não há sessões registradas"
          description="Use o formulário acima para começar a alimentar sua agenda. Cada sessão passa a contar no dashboard, cronograma e revisões."
        />
      ) : (
        <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse hidden md:table">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Data</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Matéria</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Duração</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Exercícios</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Revisões</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-sm">
                {visibleSessions.map((session) => {
                  const isOwnRecord = session.userId === currentUser?.uid;
                  return (
                    <tr key={session.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-slate-800">{formatDateBR(session.dataSessao)}</div>
                        <div className="text-xs text-slate-400 font-medium">{session.horaInicio || 'Sem horário'}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-slate-800">{subjectLabelMap[session.subjectId] || 'Matéria removida'}</div>
                        <div className="text-xs text-slate-400 font-medium truncate max-w-[280px]">
                          {session.observacoes || 'Sem observações'}
                        </div>
                      </td>
                      <td className="p-4 font-black text-slate-800">{formatMinutes(session.duracaoMinutos)}</td>
                      <td className="p-4">
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black bg-violet-50 text-violet-600">
                          {session.acertos}/{session.exerciciosResolvidos}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1.5 max-w-[250px]">
                          {session.datasRevisao.slice(0, 2).map((date) => (
                            <span key={date} className="px-2 py-1 rounded-full text-[10px] font-black bg-blue-50 text-blue-600">
                              {formatDateBR(date)}
                            </span>
                          ))}
                          {session.datasRevisao.length > 2 && (
                            <span className="px-2 py-1 rounded-full text-[10px] font-black bg-slate-100 text-slate-500">
                              +{session.datasRevisao.length - 2}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        {isOwnRecord ? (
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleEdit(session)}
                              className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-full transition-colors"
                            >
                              <i className="fa-solid fa-pen"></i>
                            </button>
                            <button
                              onClick={() => handleDelete(session)}
                              className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors"
                            >
                              <i className="fa-solid fa-trash"></i>
                            </button>
                          </div>
                        ) : (
                          <div className="text-right text-xs font-black text-slate-400 uppercase tracking-wider">Somente leitura</div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="md:hidden flex flex-col">
              {visibleSessions.map((session) => {
                const isOwnRecord = session.userId === currentUser?.uid;
                return (
                  <div key={`mobile-${session.id}`} className="p-4 border-b border-slate-100 flex flex-col gap-3">
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <h4 className="font-black text-slate-800 truncate">{subjectLabelMap[session.subjectId] || 'Matéria removida'}</h4>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                          {formatDateBR(session.dataSessao)} {session.horaInicio ? `• ${session.horaInicio}` : ''}
                        </p>
                      </div>
                      <span className="text-sm font-black text-slate-800 shrink-0">{formatMinutes(session.duracaoMinutos)}</span>
                    </div>
                    <div className="bg-slate-50 rounded-2xl p-3 text-sm text-slate-500">
                      {session.observacoes || 'Sem observações para esta sessão.'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-violet-50 text-violet-600">
                        {session.acertos}/{session.exerciciosResolvidos} acertos
                      </span>
                      {session.datasRevisao.slice(0, 2).map((date) => (
                        <span key={date} className="px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-50 text-blue-600">
                          {formatDateBR(date)}
                        </span>
                      ))}
                    </div>
                    {isOwnRecord && (
                      <div className="flex gap-2">
                        <button onClick={() => handleEdit(session)} className="flex-1 py-2 rounded-xl bg-blue-50 text-blue-600 font-bold text-sm">
                          <i className="fa-solid fa-pen mr-1"></i> Editar
                        </button>
                        <button onClick={() => handleDelete(session)} className="w-11 rounded-xl bg-red-50 text-red-600 font-bold">
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Agenda;
