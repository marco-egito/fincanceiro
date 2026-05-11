import { useNavigate } from 'react-router-dom';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickAddModal = ({ isOpen, onClose }: QuickAddModalProps) => {
  const navigate = useNavigate();
  const dialogRef = useDialogAccessibility(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1100] transition-opacity"
        onClick={onClose}
      />
      
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-add-title"
        className="fixed bottom-0 left-0 right-0 sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:-translate-x-1/2 sm:-translate-y-1/2 bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:w-full sm:max-w-md z-[1110] shadow-2xl animate-in slide-in-from-bottom sm:slide-in-from-bottom-0 sm:fade-in sm:zoom-in-95 duration-200"
      >
        
        <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mb-6 sm:hidden" />
        
        <div className="text-center mb-6">
          <h2 id="quick-add-title" className="text-2xl font-black text-slate-800">Novo Registro</h2>
          <p className="text-sm font-bold text-slate-500 mt-1">O que você gostaria de anotar agora?</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <button 
            onClick={() => { onClose(); navigate('/despesas', { state: { openDespesaModal: true } }); }}
            className="flex flex-col items-center justify-center gap-3 p-5 rounded-2xl border-2 border-red-100 bg-red-50 hover:bg-red-100 hover:border-red-200 transition-all group"
          >
            <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center shadow-sm text-red-500 text-2xl group-hover:scale-110 transition-transform">
              <i className="fa-solid fa-arrow-down" />
            </div>
            <div className="text-center">
              <span className="block font-black text-red-700">Tive um Gasto</span>
              <span className="text-[10px] uppercase tracking-wide font-bold text-red-500/70">Despesa</span>
            </div>
          </button>

          <button 
            onClick={() => { onClose(); navigate('/receitas', { state: { openReceitaModal: true } }); }}
            className="flex flex-col items-center justify-center gap-3 p-5 rounded-2xl border-2 border-emerald-100 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-200 transition-all group"
          >
            <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center shadow-sm text-emerald-500 text-2xl group-hover:scale-110 transition-transform">
              <i className="fa-solid fa-arrow-up" />
            </div>
            <div className="text-center">
              <span className="block font-black text-emerald-700">Recebi Dinheiro</span>
              <span className="text-[10px] uppercase tracking-wide font-bold text-emerald-500/70">Receita</span>
            </div>
          </button>
          
          <button 
            onClick={() => { onClose(); navigate('/investimentos'); }}
            className="col-span-2 flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center shrink-0">
                <i className="fa-solid fa-piggy-bank" />
              </div>
              <div className="text-left">
                <span className="block font-bold text-slate-700">Guarda e Investimentos</span>
                <span className="text-[11px] font-bold text-slate-500">Poupar para o futuro</span>
              </div>
            </div>
            <i className="fa-solid fa-chevron-right text-slate-300" />
          </button>

        </div>

      </div>
    </>
  );
};
