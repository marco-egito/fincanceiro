import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { StudySettingsRepository } from '../services/db/StudySettingsRepository';
import { DEFAULT_REVIEW_INTERVALS, StudySettings } from '../types/study';
import { normalizeIntervals } from '../utils/studyCalculators';

const Configuracoes = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<StudySettings | null>(null);
  const [intervalsText, setIntervalsText] = useState(DEFAULT_REVIEW_INTERVALS.join(', '));
  const [defaultStudyGoalMinutes, setDefaultStudyGoalMinutes] = useState(60);
  const [defaultReadingGoalPages, setDefaultReadingGoalPages] = useState(20);
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(1);

  useEffect(() => {
    if (!currentUser) return;

    const repo = new StudySettingsRepository(currentUser.uid);
    return repo.listenSettings((config) => {
      setSettings(config);
      setIntervalsText(config.reviewIntervalsDays.join(', '));
      setDefaultStudyGoalMinutes(config.defaultStudyGoalMinutes);
      setDefaultReadingGoalPages(config.defaultReadingGoalPages);
      setWeekStartsOn(config.weekStartsOn);
      setLoading(false);
    });
  }, [currentUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const normalizedIntervals = normalizeIntervals(intervalsText);
    if (!normalizedIntervals.length) {
      toast.error('Informe ao menos um intervalo de revisão válido.');
      return;
    }

    try {
      const repo = new StudySettingsRepository(currentUser.uid);
      await repo.updateSettings({
        reviewIntervalsDays: normalizedIntervals,
        defaultStudyGoalMinutes,
        defaultReadingGoalPages,
        weekStartsOn,
      });
      toast.success('Configurações salvas.');
    } catch {
      toast.error('Não foi possível salvar as configurações.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500">
      <section className="grid grid-cols-1 xl:grid-cols-[1.1fr_0.9fr] gap-6">
        <form onSubmit={handleSubmit} className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
          <div className="mb-5">
            <h3 className="text-lg font-black text-slate-800">Parâmetros do módulo</h3>
            <p className="text-sm text-slate-500">Defina revisões padrão, metas e base de cálculo para o seu fluxo.</p>
          </div>

          {loading ? (
            <div className="h-64 animate-pulse rounded-2xl bg-slate-50"></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Intervalos de revisão</span>
                <input
                  type="text"
                  value={intervalsText}
                  onChange={(e) => setIntervalsText(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                  placeholder="7, 15, 30, 90..."
                />
                <p className="text-xs text-slate-400 font-bold">Use vírgulas para separar os dias. Exemplo: 7, 15, 30, 90</p>
              </label>

              <label className="space-y-2">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Meta diária de estudo</span>
                <input
                  type="number"
                  min={0}
                  value={defaultStudyGoalMinutes}
                  onChange={(e) => setDefaultStudyGoalMinutes(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Meta diária de leitura</span>
                <input
                  type="number"
                  min={0}
                  value={defaultReadingGoalPages}
                  onChange={(e) => setDefaultReadingGoalPages(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Início da semana</span>
                <select
                  value={weekStartsOn}
                  onChange={(e) => setWeekStartsOn(Number(e.target.value) as 0 | 1)}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-400"
                >
                  <option value={1}>Segunda-feira</option>
                  <option value={0}>Domingo</option>
                </select>
              </label>

              <div className="md:col-span-2 pt-2 flex justify-end">
                <button className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-5 py-3 rounded-2xl shadow-lg shadow-emerald-600/20 transition-all">
                  Salvar configurações
                </button>
              </div>
            </div>
          )}
        </form>

        <div className="space-y-6">
          <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
            <div className="mb-4">
              <h3 className="text-lg font-black text-slate-800">Escopo do site</h3>
              <p className="text-sm text-slate-500">O módulo foi estruturado para reproduzir o núcleo da planilha.</p>
            </div>
            <div className="space-y-3">
              {[
                'Dashboard com horas, disciplinas, leituras e acertos',
                'Agenda para registrar sessões e gerar revisões',
                'Cronograma com cursos, links e status',
                'Leitura com progresso, saldo e páginas por dia',
              ].map((item) => (
                <div key={item} className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-check"></i>
                  </div>
                  <p className="text-sm font-bold text-slate-600">{item}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-6">
            <div className="mb-4">
              <h3 className="text-lg font-black text-slate-800">Coleções previstas</h3>
              <p className="text-sm text-slate-500">Estrutura sugerida no Firestore para o módulo.</p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {['study_subjects', 'study_plans', 'study_sessions', 'study_reading_items', 'study_settings'].map((item) => (
                <div key={item} className="px-4 py-3 rounded-2xl bg-slate-50 border border-slate-100 text-sm font-black text-slate-700">
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#2A3B4E] to-[#3F4D46] rounded-[24px] p-6 text-white shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center mb-4">
              <i className="fa-solid fa-lightbulb text-xl"></i>
            </div>
            <h3 className="text-xl font-black mb-2">Próximo passo recomendado</h3>
            <p className="text-sm text-white/80 leading-relaxed">
              Importar o histórico da planilha operacional para preencher agenda, cronograma e leitura com os dados reais
              já acumulados ao longo do tempo.
            </p>
            {settings && (
              <div className="mt-5 text-xs font-bold text-white/70 uppercase tracking-wider">
                Revisões atuais: {settings.reviewIntervalsDays.join(', ')} dias
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Configuracoes;
