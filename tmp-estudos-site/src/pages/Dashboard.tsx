import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';
import { StudyStatCard } from '../components/StudyStatCard';
import { EmptyState } from '../components/EmptyState';
import { StudySubjectsRepository } from '../services/db/StudySubjectsRepository';
import { StudyPlansRepository } from '../services/db/StudyPlansRepository';
import { StudySessionsRepository } from '../services/db/StudySessionsRepository';
import { ReadingItemsRepository } from '../services/db/ReadingItemsRepository';
import { calculateAccuracyRate, calculateReadingProgress, filterSessionsByPeriod, formatMinutes } from '../utils/studyCalculators';
import { ReadingItem, StudyPlan, StudySession, StudySubject } from '../types/study';

const PIE_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444'];
const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const PremiumTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl rounded-2xl p-4 min-w-[160px]">
      {label && <p className="text-slate-500 font-bold text-xs mb-2 uppercase tracking-wide">{label}</p>}
      <div className="space-y-2">
        {payload.map((entry: any, index: number) => (
          <div key={`${entry.name}-${index}`} className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color || entry.fill }}></div>
              <span className="text-sm font-bold text-slate-700">{entry.name}</span>
            </div>
            <span className="text-sm font-black text-slate-900">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { currentUser } = useAuth();
  const [filters, setFilters] = useState<FilterState | null>(null);
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<StudySubject[]>([]);
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [readings, setReadings] = useState<ReadingItem[]>([]);

  useEffect(() => {
    if (!currentUser || !filters) return;

    setLoading(true);
    const status = {
      subjects: false,
      plans: false,
      sessions: false,
      readings: false,
    };

    const markReady = (key: keyof typeof status) => {
      status[key] = true;
      if (Object.values(status).every(Boolean)) {
        setLoading(false);
      }
    };

    const subjectsRepo = new StudySubjectsRepository(currentUser.uid);
    const plansRepo = new StudyPlansRepository(currentUser.uid);
    const sessionsRepo = new StudySessionsRepository(currentUser.uid);
    const readingsRepo = new ReadingItemsRepository(currentUser.uid);

    const unsubSubjects = subjectsRepo.listenSubjects(filters.users, (data) => {
      setSubjects(data);
      markReady('subjects');
    });

    const unsubPlans = plansRepo.listenPlans(filters.users, (data) => {
      setPlans(data);
      markReady('plans');
    });

    const unsubSessions = sessionsRepo.listenSessions(filters.users, (data) => {
      setSessions(data);
      markReady('sessions');
    });

    const unsubReadings = readingsRepo.listenReadingItems(filters.users, (data) => {
      setReadings(data);
      markReady('readings');
    });

    return () => {
      unsubSubjects();
      unsubPlans();
      unsubSessions();
      unsubReadings();
    };
  }, [currentUser, filters]);

  const filteredSessions = filters ? filterSessionsByPeriod(sessions, filters.year, filters.month) : [];
  const subjectNames = Object.fromEntries(subjects.map((item) => [item.id || '', item.nome]));
  const totalMinutes = filteredSessions.reduce((acc, item) => acc + item.duracaoMinutos, 0);
  const totalExercises = filteredSessions.reduce((acc, item) => acc + item.exerciciosResolvidos, 0);
  const totalCorrect = filteredSessions.reduce((acc, item) => acc + item.acertos, 0);
  const activePlans = plans.filter((plan) => plan.status === 'em_andamento');
  const activeReadings = readings.filter((item) => item.status === 'em_andamento');

  const monthlyMap: Record<string, number> = {};
  for (const month of MONTH_LABELS) monthlyMap[month] = 0;
  sessions
    .filter((session) => session.dataSessao.startsWith(filters?.year || `${new Date().getFullYear()}`))
    .forEach((session) => {
      const monthIndex = Number(session.dataSessao.split('-')[1]) - 1;
      monthlyMap[MONTH_LABELS[monthIndex]] += session.duracaoMinutos;
    });
  const monthlyData = MONTH_LABELS.map((month) => ({
    name: month,
    horas: Number((monthlyMap[month] / 60).toFixed(1)),
  }));

  const weekdayMap: Record<string, number> = {};
  for (const label of WEEKDAY_LABELS) weekdayMap[label] = 0;
  filteredSessions.forEach((session) => {
    const dayLabel = WEEKDAY_LABELS[new Date(`${session.dataSessao}T12:00:00`).getDay()];
    weekdayMap[dayLabel] += session.duracaoMinutos;
  });
  const weekdayData = WEEKDAY_LABELS.map((label) => ({
    name: label,
    horas: Number((weekdayMap[label] / 60).toFixed(1)),
  }));

  const subjectTotalsMap: Record<string, { name: string; minutos: number }> = {};
  filteredSessions.forEach((session) => {
    const name = subjectNames[session.subjectId] || 'Matéria removida';
    if (!subjectTotalsMap[session.subjectId]) {
      subjectTotalsMap[session.subjectId] = { name, minutos: 0 };
    }
    subjectTotalsMap[session.subjectId].minutos += session.duracaoMinutos;
  });
  const subjectChartData = Object.values(subjectTotalsMap)
    .sort((a, b) => b.minutos - a.minutos)
    .slice(0, 7)
    .map((item) => ({
      name: item.name.length > 16 ? `${item.name.slice(0, 16)}...` : item.name,
      horas: Number((item.minutos / 60).toFixed(1)),
    }));

  const readingStatusMap = {
    em_andamento: readings.filter((item) => item.status === 'em_andamento').length,
    concluido: readings.filter((item) => item.status === 'concluido').length,
    pausado: readings.filter((item) => item.status === 'pausado').length,
  };
  const readingStatusData = [
    { name: 'Em andamento', value: readingStatusMap.em_andamento },
    { name: 'Concluído', value: readingStatusMap.concluido },
    { name: 'Pausado', value: readingStatusMap.pausado },
  ].filter((item) => item.value > 0);

  const readingProgress = readings.map((item) => calculateReadingProgress(item));
  const averageReadingProgress = readingProgress.length
    ? Math.round((readingProgress.reduce((acc, item) => acc + item.progressPercent, 0) / readingProgress.length) * 100)
    : 0;
  const pagesRead = readingProgress.reduce((acc, item) => acc + item.pagesRead, 0);

  const topSubjects = Object.values(subjectTotalsMap).sort((a, b) => b.minutos - a.minutos).slice(0, 5);

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      {document.getElementById('header-filters-portal') &&
        createPortal(
          <div className="bg-white/15 border border-white/10 p-2 sm:p-2.5 rounded-[20px] shadow-sm w-full md:w-auto">
            <DashboardFilters onFilterChange={setFilters} />
          </div>,
          document.getElementById('header-filters-portal')!
        )}

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        <StudyStatCard
          title="Horas no período"
          value={formatMinutes(totalMinutes)}
          helper="Soma de tempo estudado com base no filtro atual."
          icon="fa-stopwatch"
          iconColor="text-blue-600"
          iconRing="ring-blue-100/70"
          iconBg="bg-blue-50"
        />
        <StudyStatCard
          title="Sessões registradas"
          value={`${filteredSessions.length}`}
          helper="Quantidade total de entradas na agenda filtrada."
          icon="fa-calendar-day"
          iconColor="text-emerald-600"
          iconRing="ring-emerald-100/70"
          iconBg="bg-emerald-50"
        />
        <StudyStatCard
          title="Disciplinas ativas"
          value={`${activePlans.length}`}
          helper="Matérias ou cursos com cronograma em andamento."
          icon="fa-route"
          iconColor="text-amber-600"
          iconRing="ring-amber-100/70"
          iconBg="bg-amber-50"
        />
        <StudyStatCard
          title="Taxa de acerto"
          value={`${Math.round(calculateAccuracyRate(totalExercises, totalCorrect) * 100)}%`}
          helper="Cálculo consolidado com base em exercícios e acertos."
          icon="fa-bullseye"
          iconColor="text-violet-600"
          iconRing="ring-violet-100/70"
          iconBg="bg-violet-50"
        />
        <StudyStatCard
          title="Leituras ativas"
          value={`${activeReadings.length}`}
          helper={`${averageReadingProgress}% de avanço médio e ${pagesRead} páginas já lidas.`}
          icon="fa-book-open"
          iconColor="text-rose-600"
          iconRing="ring-rose-100/70"
          iconBg="bg-rose-50"
        />
      </section>

      {loading ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="bg-white rounded-[24px] border border-slate-100 p-6 h-[340px] animate-pulse">
              <div className="h-5 w-40 rounded bg-slate-100 mb-6"></div>
              <div className="h-[260px] rounded-2xl bg-slate-100"></div>
            </div>
          ))}
        </div>
      ) : filteredSessions.length === 0 && readings.length === 0 && plans.length === 0 ? (
        <EmptyState
          icon="fa-seedling"
          title="Seu painel de estudos ainda está vazio"
          description="Cadastre cronogramas, registre sessões na agenda e inclua leituras para que o dashboard comece a consolidar as métricas."
        />
      ) : (
        <>
          <section className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-6">
            <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-5">
              <div className="flex items-center justify-between gap-4 mb-5">
                <div>
                  <h3 className="text-lg font-black text-slate-800">Estudo mensal</h3>
                  <p className="text-sm text-slate-500">Horas estudadas por mês no ano selecionado.</p>
                </div>
                <span className="text-xs font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
                  {filters?.year || new Date().getFullYear()}
                </span>
              </div>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <RechartsTooltip content={<PremiumTooltip />} />
                    <Bar dataKey="horas" name="Horas" fill="#3B82F6" radius={[10, 10, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-5">
              <div className="mb-5">
                <h3 className="text-lg font-black text-slate-800">Leituras por status</h3>
                <p className="text-sm text-slate-500">Distribuição geral dos livros cadastrados.</p>
              </div>
              <div className="h-[320px]">
                {readingStatusData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={readingStatusData} dataKey="value" nameKey="name" innerRadius={70} outerRadius={100} paddingAngle={4}>
                        {readingStatusData.map((item, index) => (
                          <Cell key={item.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<PremiumTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm font-bold text-slate-400">
                    Nenhuma leitura cadastrada ainda.
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-5">
              <div className="mb-5">
                <h3 className="text-lg font-black text-slate-800">Distribuição semanal</h3>
                <p className="text-sm text-slate-500">Como o esforço ficou distribuído pelos dias da semana.</p>
              </div>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weekdayData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <RechartsTooltip content={<PremiumTooltip />} />
                    <Line type="monotone" dataKey="horas" name="Horas" stroke="#10B981" strokeWidth={3} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-5">
              <div className="mb-5">
                <h3 className="text-lg font-black text-slate-800">Tempo por disciplina</h3>
                <p className="text-sm text-slate-500">As matérias com maior carga no período filtrado.</p>
              </div>
              <div className="h-[320px]">
                {subjectChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={subjectChartData} margin={{ left: 18 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 12, fill: '#64748b' }}
                        width={120}
                      />
                      <RechartsTooltip content={<PremiumTooltip />} />
                      <Bar dataKey="horas" name="Horas" fill="#6366F1" radius={[0, 10, 10, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm font-bold text-slate-400">
                    Registre sessões para ver a comparação entre disciplinas.
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-6">
            <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
              <div className="flex items-center justify-between gap-4 mb-5">
                <div>
                  <h3 className="text-lg font-black text-slate-800">Prioridades em andamento</h3>
                  <p className="text-sm text-slate-500">Matérias mais estudadas no recorte atual.</p>
                </div>
                <span className="text-xs font-black uppercase tracking-wider text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                  {topSubjects.length} destacadas
                </span>
              </div>
              <div className="space-y-3">
                {topSubjects.length > 0 ? (
                  topSubjects.map((subject, index) => (
                    <div key={`${subject.name}-${index}`} className="flex items-center justify-between gap-4 bg-slate-50 rounded-2xl px-4 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center font-black shrink-0">
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-black text-slate-800 truncate">{subject.name}</h4>
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Disciplina em foco</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-black text-slate-800">{formatMinutes(subject.minutos)}</div>
                        <div className="text-xs font-bold text-slate-400">tempo total</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm font-bold text-slate-400">Ainda não há disciplinas com tempo registrado.</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
              <div className="mb-5">
                <h3 className="text-lg font-black text-slate-800">Leitura consolidada</h3>
                <p className="text-sm text-slate-500">Média de avanço e livros mais ativos.</p>
              </div>
              <div className="space-y-4">
                <div className="bg-slate-50 rounded-2xl p-4">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Avanço médio</p>
                  <div className="text-3xl font-black text-slate-800 mt-1">{averageReadingProgress}%</div>
                </div>
                <div className="bg-slate-50 rounded-2xl p-4">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Páginas já lidas</p>
                  <div className="text-3xl font-black text-slate-800 mt-1">{pagesRead}</div>
                </div>
                <div className="space-y-3">
                  {activeReadings.slice(0, 3).map((item) => {
                    const progress = calculateReadingProgress(item);
                    return (
                      <div key={item.id} className="border border-slate-100 rounded-2xl p-4">
                        <div className="flex items-start justify-between gap-4 mb-2">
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
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.round(progress.progressPercent * 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                  {activeReadings.length === 0 && (
                    <p className="text-sm font-bold text-slate-400">Nenhuma leitura ativa cadastrada no momento.</p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default Dashboard;
