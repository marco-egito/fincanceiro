import { useEffect, useMemo, useState } from 'react';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { Cartao } from '../../services/db/CartoesRepository';

interface CardEditorModalProps {
  open: boolean;
  card?: Cartao | null;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (payload: Omit<Cartao, 'id' | 'userId'>) => Promise<void> | void;
}

const DEFAULT_GRADIENTS = [
  'from-slate-800 to-slate-950',
  'from-blue-700 to-indigo-900',
  'from-emerald-600 to-teal-800',
  'from-fuchsia-700 to-violet-900',
  'from-amber-500 to-orange-700',
];

export const CardEditorModal = ({ open, card, saving = false, onClose, onSubmit }: CardEditorModalProps) => {
  const dialogRef = useDialogAccessibility(open, onClose);
  const [nome, setNome] = useState('');
  const [banco, setBanco] = useState('');
  const [limite, setLimite] = useState('');
  const [fechamento, setFechamento] = useState('1');
  const [vencimento, setVencimento] = useState('1');
  const [finalBandeira, setFinalBandeira] = useState('');
  const [cor, setCor] = useState(DEFAULT_GRADIENTS[0]);

  useEffect(() => {
    if (!open) {
      return;
    }

    setNome(card?.nome || '');
    setBanco(card?.banco || '');
    setLimite(card?.limite?.toString() || '');
    setFechamento((card?.fechamento || card?.diaFechamento || 1).toString());
    setVencimento((card?.vencimento || card?.diaVencimento || 1).toString());
    setFinalBandeira(card?.finalBandeira || '');
    setCor(card?.cor || DEFAULT_GRADIENTS[0]);
  }, [card, open]);

  const previewName = useMemo(() => nome || 'Seu Cartão Principal', [nome]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-editor-title"
        className="relative w-full max-w-3xl rounded-[32px] bg-white p-6 shadow-2xl md:p-8"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Gestão de crédito</p>
            <h2 id="card-editor-title" className="mt-2 text-2xl font-black tracking-tight text-slate-800">
              {card?.id ? 'Editar cartão' : 'Novo cartão'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void onSubmit({
                nome: nome.trim(),
                banco: banco.trim(),
                limite: Number(limite || 0),
                fechamento: Number(fechamento || 1),
                vencimento: Number(vencimento || 1),
                diaFechamento: Number(fechamento || 1),
                diaVencimento: Number(vencimento || 1),
                finalBandeira: finalBandeira.trim(),
                cor,
              });
            }}
          >
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Nome do cartão</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(event) => setNome(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="Ex: Nubank principal"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Banco ou bandeira</label>
                <input
                  type="text"
                  value={banco}
                  onChange={(event) => setBanco(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="Ex: Nubank"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Final</label>
                <input
                  type="text"
                  maxLength={4}
                  value={finalBandeira}
                  onChange={(event) => setFinalBandeira(event.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="1234"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Limite (R$)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={limite}
                  onChange={(event) => setLimite(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="0,00"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Dia do fechamento</label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={fechamento}
                  onChange={(event) => setFechamento(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Dia do vencimento</label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={vencimento}
                  onChange={(event) => setVencimento(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-3 block text-xs font-black uppercase tracking-wider text-slate-500">Visual do cartão</label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {DEFAULT_GRADIENTS.map((gradient) => (
                  <button
                    key={gradient}
                    type="button"
                    onClick={() => setCor(gradient)}
                    className={`h-14 rounded-2xl bg-gradient-to-br ${gradient} transition-all ${cor === gradient ? 'ring-4 ring-blue-100 ring-offset-2' : 'hover:-translate-y-0.5'}`}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-2xl bg-blue-600 py-4 text-lg font-black text-white shadow-lg shadow-blue-200 transition-all hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? <i className="fa-solid fa-circle-notch fa-spin" /> : card?.id ? 'Atualizar cartão' : 'Salvar cartão'}
            </button>
          </form>

          <div className="rounded-[30px] border border-slate-100 bg-slate-50 p-5">
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Prévia</p>
            <div className={`mt-4 h-56 rounded-[28px] bg-gradient-to-br ${cor} p-6 text-white shadow-2xl`}>
              <div className="h-11 w-14 rounded-xl bg-white/20 shadow-inner" />
              <div className="mt-10">
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-white/70">Limite disponível</p>
                <h3 className="mt-2 text-3xl font-black tracking-tight">
                  R$ {Number(limite || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h3>
              </div>
              <div className="mt-10 flex items-end justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/60">Cartão</p>
                  <p className="mt-1 text-sm font-bold">{previewName}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/60">Final</p>
                  <p className="mt-1 text-sm font-bold">**** {finalBandeira || '0000'}</p>
                </div>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-100 bg-white p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Fecha</p>
                <p className="mt-1 text-sm font-black text-slate-800">Dia {fechamento || '1'}</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Vence</p>
                <p className="mt-1 text-sm font-black text-slate-800">Dia {vencimento || '1'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
