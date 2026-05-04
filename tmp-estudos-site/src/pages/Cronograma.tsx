import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { EmptyState } from '../components/EmptyState';
import { StudyStatCard } from '../components/StudyStatCard';
import { StudyPlansRepository } from '../services/db/StudyPlansRepository';
import { StudySessionsRepository } from '../services/db/StudySessionsRepository';
import { StudySubjectsRepository } from '../services/db/StudySubjectsRepository';
import { StudyPlan, StudySession, StudyStatus, StudySubject } from '../types/study';
import { calculateStudyDays, formatDateBR, formatMinutes } from '../utils/studyCalculators';

const INITIAL_FORM = {
  subjectId: '',
  planId: '',
  nome: '',
  tipo: 'curso' as StudySubject['tipo'],
  provedor: '',
  localLabel: '',
  localUrl: '',
  dataInicio: new Date().toISOString().slice(0, 10),
  dataFim: new Date().toISOString().slice(0, 10),
  status: 'em_andamento' as StudyStatus,
  observacoes: '',
};

const Cronograma = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [subjects, setSubjects] = useState<StudySubject[]>([]);
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (!currentUser) return;

    setLoading(true);
    const subjectsRepo = new StudySubjectsRepository(currentUser.uid);
    const plansRepo = new StudyPlansRepository(currentUser.uid);
    const sessionsRepo = new StudySessionsRepository(currentUser.uid);

    const unsubSubjects = subjectsRepo.listenSubjects([currentUser.uid], (data) => setSubjects(data));
    const unsubPlans = plansRepo.listenPlans([currentUser.uid], (data) => setPlans(data));
    const unsubSessions = sessionsRepo.listenSessions([currentUser.uid], (data) => {
      setSessions(data);
      setLoading(false);
    });

    return () => {
      unsubSubjects();
      unsubPlans();
      unsubSessions();
    };
  }, [currentUser]);

  const resetForm = () => setForm(INITIAL_FORM);

  const combinedRows = plans
    .map((plan) => {
      const subject = subjects.find((item) => item.id === plan.subjectId);
      const relatedSessions = sessions.filter((session) => session.subjectId === plan.subjectId);

      const totalMinutes = relatedSessions.reduce((acc, item) => acc + item.duracaoMinutos, 0);
      const todayKey = new Date().toISOString().slice(0, 10);
      const todayMinutes = relatedSessions
        .filter((item) => item.dataSessao === todayKey)
        .reduce((acc, item) => acc + item.duracaoMinutos, 0);

      const startOfWeek = new Date();
      const currentDay = startOfWeek.getDay();
      const offset = currentDay === 0 ? 6 : currentDay - 1;
      startOfWeek.setDate(startOfWeek.getDate() - offset);
      startOfWeek.setHours(0, 0, 0, 0);
      const weeklyMinutes = relatedSessions
        .filter((item) => new Date(`${item.dataSessao}T12:00:00`) >= startOfWeek)
        .reduce((acc, item) => acc + item.duracaoMinutos, 0);

      return {
        plan,
        subject,
        totalMinutes,
        todayMinutes,
        weeklyMinutes,
      };
    })
    .filter((item) => item.subject)
    .filter((item) => {
      if (!searchTerm) return true;
      const haystack =
        `${item.subject?.nome || ''} ${item.subject?.provedor || ''} ${item.plan.status} ${item.plan.observacoes || ''}`.toLowerCase();
      return haystack.includes(searchTerm.toLowerCase());
    });

  const activeCount = plans.filter((item) => item.status === 'em_andamento').length;
  const pausedCount = plans.filter((item) => item.status === 'pausado').length;
  const concludedCount = plans.filter((item) => item.status === 'concluido').length;
  const totalTrackedMinutes = combinedRows.reduce((acc, item) => acc + item.totalMinutes, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!form.nome.trim()) {
      toast.error('Informe o nome da matéria ou curso.');
      return;
    }

    try {
      const subjectsRepo = new StudySubjectsRepository(currentUser.uid);
      const plansRepo = new StudyPlansRepository(currentUser.uid);

      if (form.subjectId && form.planId) {
        await subjectsRepo.updateSubject(form.subjectId, {
          nome: form.nome.trim(),
          tipo: form.tipo,
          provedor: form.provedor.trim(),
          localLabel: form.localLabel.trim(),
          localUrl: form.localUrl.trim(),
          ativo: form.status !== 'cancelado',
        });
        await plansRepo.updatePlan(form.planId, {
          dataInicio: form.dataInicio,
          dataFim: form.dataFim,
          status: form.status,
          observacoes: form.observacoes.trim(),
        });
        toast.success('Cronograma atualizado.');
      } else {
        const subjectId = await subjectsRepo.addSubject({
          nome: form.nome.trim(),
          tipo: form.tipo,
          provedor: form.provedor.trim(),
          localLabel: form.localLabel.trim(),
          localUrl: form.localUrl.trim(),
          ativo: form.status !== 'cancelado',
        });
        await plansRepo.addPlan({
          subjectId,
          dataInicio: form.dataInicio,
          dataFim: form.dataFim,
          status: form.status,
          observacoes: form.observacoes.trim(),
        });
        toast.success('Cronograma criado.');
      }

      resetForm();
    } catch {
      toast.error('Não foi possível salvar o cronograma.');
    }
  };

  const handleEdit = (row: (typeof combinedRows)[number]) => {
    if (!row.subject || !row.plan.id) return;
    setForm({
      subjectId: row.subject.id || '',
      planId: row.plan.id,
      nome: row.subject.nome,
      tipo: row.subject.tipo,
      provedor: row.subject.provedor || '',
      localLabel: row.subject.localLabel || '',
      localUrl: row.subject.localUrl || '',
      dataInicio: row.plan.dataInicio,
      dataFim: row.plan.dataFim,
      status: row.plan.status,
      observacoes: row.plan.observacoes || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (row: (typeof combinedRows)[number]) => {
    if (!currentUser || !row.plan.id || !row.subject?.id) return;
    if (!window.confirm('Excluir este cronograma e a matéria associada?')) return;

    try {
      const subjectsRepo = new StudySubjectsRepository(currentUser.uid);
      const plansRepo = new StudyPlansRepository(currentUser.uid);
      await plansRepo.deletePlan(row.plan.id);
      await subjectsRepo.deleteSubject(row.subject.id);
      toast.success('Cronograma removido.');
    } catch {
      toast.error('Não foi possível excluir o cronograma.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <StudyStatCard
          title="Em andamento"
          value={`${activeCount}`}
          helper="Itens com estudo ativo neste momento."
          icon="fa-play"
          iconColor="text-emerald-600"
          iconRing="ring-emerald-100/70"
          iconBg="bg-emerald-50"
        />
        <StudyStatCard
          title="Pausados"
          value={`${pausedCount}`}
          helper="Materiais interrompidos temporariamente."
          icon="fa-pause"
          iconColor="text-amber-600"
          iconRing="ring-amber-100/70"
          iconBg="bg-amber-50"
        />
        <StudyStatCard
          title="Concluídos"
          value={`${concludedCount}`}
          helper="Cursos ou matérias encerrados."
          icon="fa-check"
          iconColor="text-blue-600"
          iconRing="ring-blue-100/70"
          iconBg="bg-blue-50"
        />
        <StudyStatCard
          title="Tempo rastreado"
          value={formatMinutes(totalTrackedMinutes)}
          helper="Soma histórica ligada aos cronogramas listados."
          icon="fa-hourglass-half"
          iconColor="text-violet-600"
          iconRing="ring-violet-100/70"
          iconBg="bg-violet-50"
        />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[1.1fr_1fr] gap-6">
        <form onSubmit={handleSubmit} className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-lg font-black text-slate-800">{form.planId ? 'Editar cronograma' : 'Novo cronograma'}</h3>
              <p className="text-sm text-slate-500">Cadastre cursos, matérias, links e período de acompanhamento.</p>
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
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Matéria ou curso</span>
              <input
                type="text"
                value={form.nome}
                onChange={(e) => setForm((current) => ({ ...current, nome: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                placeholder="Exemplo: Formação em Avaliação Psicológica"
                required
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Tipo</span>
              <select
                value={form.tipo}
                onChange={(e) => setForm((current) => ({ ...current, tipo: e.target.value as StudySubject['tipo'] }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              >
                <option value="curso">Curso</option>
                <option value="materia">Matéria</option>
                <option value="trilha">Trilha</option>
                <option value="outro">Outro</option>
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm((current) => ({ ...current, status: e.target.value as StudyStatus }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              >
                <option value="em_andamento">Em andamento</option>
                <option value="pausado">Pausado</option>
                <option value="concluido">Concluído</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Provedor</span>
              <input
                type="text"
                value={form.provedor}
                onChange={(e) => setForm((current) => ({ ...current, provedor: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                placeholder="Hotmart, Coursera, faculdade..."
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Nome do local</span>
              <input
                type="text"
                value={form.localLabel}
                onChange={(e) => setForm((current) => ({ ...current, localLabel: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                placeholder="Área do aluno, Google Drive, biblioteca..."
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Link</span>
              <input
                type="url"
                value={form.localUrl}
                onChange={(e) => setForm((current) => ({ ...current, localUrl: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                placeholder="https://..."
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Data inicial</span>
              <input
                type="date"
                value={form.dataInicio}
                onChange={(e) => setForm((current) => ({ ...current, dataInicio: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Data final</span>
              <input
                type="date"
                value={form.dataFim}
                onChange={(e) => setForm((current) => ({ ...current, dataFim: e.target.value }))}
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
                placeholder="Anote objetivo, módulo atual, foco do ciclo ou material complementar."
              />
            </label>
          </div>

          <div className="mt-5 flex justify-end">
            <button className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-5 py-3 rounded-2xl shadow-lg shadow-emerald-600/20 transition-all">
              {form.planId ? 'Salvar alterações' : 'Criar cronograma'}
            </button>
          </div>
        </form>

        <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
          <div className="mb-4">
            <h3 className="text-lg font-black text-slate-800">Busca rápida</h3>
            <p className="text-sm text-slate-500">Filtre por matéria, provedor, status ou anotações.</p>
          </div>
          <div className="relative mb-5">
            <i className="fa-solid fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
            <input
              type="text"
              placeholder="Exemplo: coursera, biomedicina, pausado..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-blue-400"
            />
          </div>

          <div className="space-y-3 max-h-[530px] overflow-y-auto pr-1">
            {combinedRows.slice(0, 10).map((row) => (
              <div key={row.plan.id} className="border border-slate-100 rounded-2xl p-4">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="min-w-0">
                    <h4 className="font-black text-slate-800 truncate">{row.subject?.nome}</h4>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
                      {row.subject?.provedor || 'Sem provedor'} • {row.plan.status.replace('_', ' ')}
                    </p>
                  </div>
                  <span className="text-xs font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full shrink-0">
                    {formatMinutes(row.totalMinutes)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-slate-50 rounded-xl p-2.5">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Hoje</div>
                    <div className="text-sm font-black text-slate-800 mt-1">{formatMinutes(row.todayMinutes)}</div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-2.5">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Semana</div>
                    <div className="text-sm font-black text-slate-800 mt-1">{formatMinutes(row.weeklyMinutes)}</div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-2.5">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Dias</div>
                    <div className="text-sm font-black text-slate-800 mt-1">
                      {calculateStudyDays(row.plan.dataInicio, row.plan.dataFim)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {!loading && combinedRows.length === 0 && (
              <p className="text-sm font-bold text-slate-400">Nenhum cronograma encontrado com os filtros atuais.</p>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="bg-white rounded-[24px] border border-slate-100 p-6 h-60 animate-pulse"></div>
      ) : combinedRows.length === 0 ? (
        <EmptyState
          icon="fa-route"
          title="Nenhum cronograma cadastrado"
          description="Cadastre as matérias ou cursos que você quer acompanhar. O site vai consolidar horas diárias, semanais e totais a partir das sessões da agenda."
        />
      ) : (
        <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse hidden md:table">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Matéria</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Período</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Tempo</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider">Link</th>
                  <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-wider text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-sm">
                {combinedRows.map((row) => (
                  <tr key={row.plan.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-4">
                      <div className="font-black text-slate-800">{row.subject?.nome}</div>
                      <div className="text-xs text-slate-400 font-medium">{row.subject?.provedor || 'Sem provedor informado'}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-slate-700">{formatDateBR(row.plan.dataInicio)} até {formatDateBR(row.plan.dataFim)}</div>
                      <div className="text-xs text-slate-400 font-medium">{calculateStudyDays(row.plan.dataInicio, row.plan.dataFim)} dias planejados</div>
                    </td>
                    <td className="p-4">
                      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-600">
                        {row.plan.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="font-black text-slate-800">{formatMinutes(row.totalMinutes)}</div>
                      <div className="text-xs text-slate-400 font-medium">
                        hoje {formatMinutes(row.todayMinutes)} • semana {formatMinutes(row.weeklyMinutes)}
                      </div>
                    </td>
                    <td className="p-4">
                      {row.subject?.localUrl ? (
                        <a
                          href={row.subject.localUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 text-sm font-black text-emerald-600 hover:text-emerald-700"
                        >
                          <i className="fa-solid fa-arrow-up-right-from-square"></i>
                          {row.subject.localLabel || 'Abrir local'}
                        </a>
                      ) : (
                        <span className="text-xs font-bold text-slate-400">Sem link</span>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => handleEdit(row)} className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-full transition-colors">
                          <i className="fa-solid fa-pen"></i>
                        </button>
                        <button onClick={() => handleDelete(row)} className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors">
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="md:hidden flex flex-col">
              {combinedRows.map((row) => (
                <div key={`mobile-${row.plan.id}`} className="p-4 border-b border-slate-100 flex flex-col gap-3">
                  <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <h4 className="font-black text-slate-800 truncate">{row.subject?.nome}</h4>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{row.plan.status.replace('_', ' ')}</p>
                    </div>
                    <span className="text-xs font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full shrink-0">
                      {formatMinutes(row.totalMinutes)}
                    </span>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-3 text-sm text-slate-500">
                    {formatDateBR(row.plan.dataInicio)} até {formatDateBR(row.plan.dataFim)}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleEdit(row)} className="flex-1 py-2 rounded-xl bg-blue-50 text-blue-600 font-bold text-sm">
                      <i className="fa-solid fa-pen mr-1"></i> Editar
                    </button>
                    <button onClick={() => handleDelete(row)} className="w-11 rounded-xl bg-red-50 text-red-600 font-bold">
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cronograma;
