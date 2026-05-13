import { useDialogAccessibility } from '../hooks/useDialogAccessibility';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  onClose: () => void;
  onConfirm: () => void;
}

export const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'default',
  onClose,
  onConfirm,
}: ConfirmDialogProps) => {
  const dialogRef = useDialogAccessibility(open, onClose);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-[1250] bg-slate-950/55 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-[1260] flex items-center justify-center p-4">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="w-full max-w-lg rounded-[30px] border border-slate-100 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200"
        >
          <div className="flex items-start gap-4">
            <div
              className={`mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                tone === 'danger' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'
              }`}
            >
              <i className={`fa-solid ${tone === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-question'}`} />
            </div>
            <div className="min-w-0">
              <h2 id="confirm-dialog-title" className="text-xl font-black text-slate-800">
                {title}
              </h2>
              <p className="mt-2 text-sm font-medium leading-relaxed text-slate-500">{description}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-slate-200 px-5 py-3 font-black text-slate-600 transition-colors hover:bg-slate-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-2xl px-5 py-3 font-black text-white shadow-lg transition-colors ${
                tone === 'danger'
                  ? 'bg-red-600 hover:bg-red-700 shadow-red-600/20'
                  : 'bg-slate-900 hover:bg-slate-800 shadow-slate-900/20'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
