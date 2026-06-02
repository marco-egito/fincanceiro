import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Assinatura } from '../services/db/AssinaturasRepository';
import { DespesasRepository, Despesa } from '../services/db/DespesasRepository';
import { CategoriaConfig } from '../services/db/AdminRepository';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import toast from 'react-hot-toast';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  assinaturasAtivas: Assinatura[];
  categorias: CategoriaConfig[];
}

export const GeradorAssinaturasModal = ({ isOpen, onClose, assinaturasAtivas, categorias }: Props) => {
  const { currentUser } = useAuth();
  const dialogRef = useDialogAccessibility(isOpen, onClose);
  
  const [valoresPreenchidos, setValoresPreenchidos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  
  useEffect(() => {
    if (isOpen) {
      const iniciais: Record<string, string> = {};
      assinaturasAtivas.forEach(a => {
        iniciais[a.id] = a.valorBase.toString();
      });
      setValoresPreenchidos(iniciais);
    }
  }, [isOpen, assinaturasAtivas]);

  const handleValorChange = (id: string, val: string) => {
    setValoresPreenchidos(prev => ({ ...prev, [id]: val }));
  };

  const handleGerar = async () => {
    if (!currentUser) return;
    
    // Validar se todos os valores estão preenchidos
    for (const ass of assinaturasAtivas) {
      if (!valoresPreenchidos[ass.id] || parseFloat(valoresPreenchidos[ass.id].replace(',', '.')) <= 0) {
        toast.error(`A assinatura "${ass.descricao}" precisa de um valor válido!`);
        return;
      }
    }

    setLoading(true);
    try {
      const despesasRepo = new DespesasRepository(currentUser.uid);
      const hoje = new Date();
      const mesAtual = (hoje.getMonth() + 1).toString().padStart(2, '0');
      const anoAtual = hoje.getFullYear().toString();

      // Vamos gerar um a um (ou poderiamos usar batch)
      const promessas = assinaturasAtivas.map(ass => {
        const dataVencimento = `${anoAtual}-${mesAtual}-${ass.diaVencimento.toString().padStart(2, '0')}`;
        const valorFinal = parseFloat(valoresPreenchidos[ass.id].replace(',', '.'));
        
        const novaDespesa: Omit<Despesa, 'id' | 'createdAt' | 'updatedAt'> = {
          userId: currentUser.uid,
          descricao: ass.descricao,
          valor: valorFinal,
          data: dataVencimento,
          categoriaId: ass.categoriaId,
          status: 'pendente', // Cai como pendente para ser pago no dia
          recorrente: false, // O contrato é recorrente, a despesa gerada é unica
          pago: false,
        };
        
        return despesasRepo.addDespesa(novaDespesa);
      });

      await Promise.all(promessas);
      toast.success(`${promessas.length} assinaturas foram lançadas nas suas Despesas deste mês!`);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao gerar as assinaturas.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1100] transition-opacity" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className="fixed inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 bg-white rounded-3xl z-[1110] shadow-2xl flex flex-col md:w-[90vw] md:max-w-2xl md:max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-300"
      >
        <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-orange-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 shadow-inner">
              <i className="fa-solid fa-bolt"></i>
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Lançar Mês Atual</h2>
              <p className="text-xs font-bold text-slate-500 tracking-wider">Aprovação das contas para a tabela</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-200 text-slate-400 transition-colors">
            <i className="fa-solid fa-times"></i>
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6 flex flex-col gap-4">
           <div className="bg-blue-50 text-blue-800 p-4 rounded-xl text-sm font-bold border border-blue-100 mb-2">
             Verifique os valores. Você pode alterar manualmente o preço das contas "Variáveis" (como Luz e Água) antes de confirmar o lançamento deste mês!
           </div>
           
           <div className="flex flex-col gap-3">
             {assinaturasAtivas.map(ass => {
               const cat = categorias.find(c => c.id === ass.categoriaId);
               return (
                 <div key={ass.id} className={`flex items-center justify-between p-4 rounded-2xl border ${ass.tipoValor === 'variavel' ? 'bg-orange-50/30 border-orange-200' : 'bg-slate-50 border-slate-100'}`}>
                    <div className="flex items-center gap-4 flex-1">
                      <div className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-400">
                        <i className={`fa-solid ${cat?.icone || 'fa-tag'}`}></i>
                      </div>
                      <div>
                        <div className="font-black text-slate-800">{ass.descricao}</div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Vence dia {ass.diaVencimento}</div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 w-32">
                       {ass.tipoValor === 'variavel' && <span className="text-[10px] font-black text-orange-500 uppercase tracking-wider">Valor Variável</span>}
                       <input 
                         type="number" 
                         step="0.01"
                         value={valoresPreenchidos[ass.id] || ''}
                         onChange={(e) => handleValorChange(ass.id, e.target.value)}
                         className={`w-full p-2 text-right rounded-lg font-bold outline-none transition-all ${ass.tipoValor === 'variavel' ? 'bg-white border-2 border-orange-300 focus:border-orange-500 text-orange-700' : 'bg-slate-100 border border-slate-200 text-slate-600'}`}
                       />
                    </div>
                 </div>
               )
             })}
           </div>
        </div>
        
        <div className="p-6 bg-slate-50 border-t border-slate-100">
          <button
            onClick={handleGerar}
            disabled={loading || assinaturasAtivas.length === 0}
            className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-4 rounded-xl shadow-xl shadow-slate-200 transition-all disabled:opacity-50 flex justify-center items-center gap-2"
          >
            {loading ? <i className="fa-solid fa-spinner fa-spin"></i> : <><i className="fa-solid fa-rocket"></i> Gerar {assinaturasAtivas.length} Contas Fixas</>}
          </button>
        </div>
      </div>
    </>
  );
};
