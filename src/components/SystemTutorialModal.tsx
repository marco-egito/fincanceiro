export interface SystemTutorialHighlight {
  icon: string;
  title: string;
  text: string;
}

interface SystemTutorialModalProps {
  eyebrow: string;
  title: string;
  description: string;
  highlights: SystemTutorialHighlight[];
  checklistTitle: string;
  checklistDescription: string;
  checklistItems: string[];
  startLabel?: string;
  dontShowAgain: boolean;
  onDontShowAgainChange: (value: boolean) => void;
  onDismiss: () => void;
  onStart: () => void;
}

export const SystemTutorialModal = ({
  eyebrow,
  title,
  description,
  highlights,
  checklistTitle,
  checklistDescription,
  checklistItems,
  startLabel = 'Começar tour',
  dontShowAgain,
  onDontShowAgainChange,
  onDismiss,
  onStart,
}: SystemTutorialModalProps) => (
  <div className="fixed inset-0 z-[1350] flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4" onClick={onDismiss}>
    <div
      className="w-full max-w-3xl overflow-hidden rounded-[32px] border border-slate-100 bg-white shadow-2xl"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
        <div className="bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.28),_transparent_45%),linear-gradient(135deg,#0f172a,#1e293b_58%,#2563eb)] p-7 text-white lg:p-8">
          <span className="inline-flex rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.24em]">
            {eyebrow}
          </span>
          <h2 className="mt-4 text-3xl font-black tracking-tight lg:text-4xl">{title}</h2>
          <p className="mt-4 text-sm leading-relaxed text-white/72 lg:text-base">{description}</p>

          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {highlights.map((item) => (
              <article key={item.title} className="rounded-[24px] border border-white/10 bg-white/8 p-4">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12 text-sm">
                  <i className={`fa-solid ${item.icon}`}></i>
                </div>
                <h3 className="text-sm font-black">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-white/70">{item.text}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="flex flex-col p-7 lg:p-8">
          <div>
            <h3 className="text-xl font-black text-slate-900">{checklistTitle}</h3>
            <p className="mt-2 text-sm text-slate-500">{checklistDescription}</p>
          </div>

          <div className="mt-6 space-y-3">
            {checklistItems.map((item, index) => (
              <div key={item} className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-black text-white">
                  {index + 1}
                </div>
                <p className="text-sm font-semibold leading-relaxed text-slate-700">{item}</p>
              </div>
            ))}
          </div>

          <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(event) => onDontShowAgainChange(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>
              <span className="block text-sm font-black text-slate-800">Não mostrar automaticamente de novo</span>
              <span className="mt-1 block text-xs text-slate-500">
                Você ainda poderá reabrir o tour nos ajustes sempre que quiser.
              </span>
            </span>
          </label>

          <div className="mt-auto flex flex-col gap-3 pt-6 sm:flex-row">
            <button
              type="button"
              onClick={onDismiss}
              className="flex-1 rounded-2xl border border-slate-200 px-5 py-3 font-black text-slate-600 transition-colors hover:bg-slate-50"
            >
              Agora não
            </button>
            <button
              type="button"
              onClick={onStart}
              className="flex-1 rounded-2xl bg-blue-600 px-5 py-3 font-black text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-700"
            >
              {startLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
);
