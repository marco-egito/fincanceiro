import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { CategoriaConfig, AdminRepository } from '../services/db/AdminRepository';
import { DespesasRepository } from '../services/db/DespesasRepository';
import { ReceitasRepository } from '../services/db/ReceitasRepository';
import { CartoesRepository, Cartao } from '../services/db/CartoesRepository';
import { ContasRepository, ContaBancaria } from '../services/db/ContasRepository';
import { useAuth } from '../context/AuthContext';
import { todayIsoDate } from '../utils/date';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';

const transactionSchema = z.object({
  valor: z.string().min(1, 'Valor é obrigatório'),
  descricao: z.string().min(3, 'Descrição muito curta'),
  data: z.string().min(1, 'Data é obrigatória'),
  categoria: z.string().min(1, 'Selecione uma categoria'),
  conta: z.string().min(1, 'Selecione uma conta'),
  situacao: z.boolean(),
  recorrente: z.boolean().optional()
});

type TransactionData = z.infer<typeof transactionSchema>;

export interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'despesa' | 'receita';
  preFilledData?: {
    descricao: string;
    valor: string;
    data: string;
    categoriaId?: string;
  };
}

export const TransactionModal = ({ isOpen, onClose, type, preFilledData }: TransactionModalProps) => {
  const { currentUser } = useAuth();
  const workspaceId = currentUser?.uid; 
  const dialogRef = useDialogAccessibility(isOpen, onClose);

  const [loading, setLoading] = useState(false);
  const [categorias, setCategorias] = useState<CategoriaConfig[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [contas, setContas] = useState<ContaBancaria[]>([]);

  const { register, handleSubmit, setValue, watch, reset, formState: { errors } } = useForm<TransactionData>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      data: todayIsoDate(),
      conta: '',
      situacao: false,
      recorrente: false
    }
  });

  const isPagoRecebido = watch('situacao');
  const isRecorrente = watch('recorrente');

  useEffect(() => {
    if (isOpen && workspaceId) {
      const unsub = AdminRepository.listenCategorias((cats) => {
        setCategorias(cats.filter(c => c.ativo && c.tipo === type));
      });
      
      const repoCartoes = new CartoesRepository(workspaceId);
      const unsubCartoes = repoCartoes.listenCartoes((data) => setCartoes(data));
      
      const repoContas = new ContasRepository(workspaceId);
      const unsubContas = repoContas.listenContas((data) => setContas(data));
      
      if (preFilledData) {
        if (preFilledData.descricao) setValue('descricao', preFilledData.descricao);
        if (preFilledData.valor) setValue('valor', preFilledData.valor);
        if (preFilledData.data) setValue('data', preFilledData.data);
        if (preFilledData.categoriaId) setValue('categoria', preFilledData.categoriaId);
      }
      
      return () => {
         unsub();
         unsubCartoes();
         unsubContas();
      };
    } else {
      reset(); // Clean form on close
    }
  }, [isOpen, type, reset, workspaceId, preFilledData, setValue]);

  if (!isOpen) return null;

  const onSubmitForm = async (data: TransactionData) => {
    if (!workspaceId) {
      toast.error('Usuário não autenticado no workspace.');
      return;
    }

    setLoading(true);
    const loadingToast = toast.loading('Salvando transação...');

    try {
      if (type === 'despesa') {
        const repo = new DespesasRepository(workspaceId);
        const c = cartoes.find(x => x.id === data.conta);
        const contaObj = contas.find(x => x.id === data.conta);
        
        await repo.addDespesa({
          descricao: data.descricao,
          valor: parseFloat(data.valor.replace(',', '.')),
          data: data.data,
          categoriaId: data.categoria,
          cartaoId: c ? data.conta : undefined,
          nomeCartao: c ? (c.nome) : undefined,
          contaId: contaObj ? data.conta : undefined,
          nomeConta: contaObj ? (contaObj.nome) : undefined,
          formaPagamento: c ? 'cartao_credito' : 'conta_corrente',
          pago: data.situacao,
          recorrente: data.recorrente
        });
      } else {
        const repo = new ReceitasRepository(workspaceId);
        const contaObj = contas.find(x => x.id === data.conta);

        await repo.addReceita({
          descricao: data.descricao,
          valor: parseFloat(data.valor.replace(',', '.')),
          data: data.data,
          categoriaId: data.categoria,
          contaId: data.conta,
          nomeConta: contaObj ? (contaObj.nome) : undefined,
          recebido: data.situacao,
          recorrente: data.recorrente
        });
      }
      
      toast.success(type === 'despesa' ? 'Despesa registrada com sucesso!' : 'Receita recebida!', { id: loadingToast });
      onClose();
    } catch (err) {
      console.error('Erro ao salvar', err);
      toast.error('Ocorreu um erro interno ao salvar.', { id: loadingToast });
    } finally {
      setLoading(false);
    }
  };

  const isDespesa = type === 'despesa';

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center pointer-events-auto">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" onClick={onClose}></div>

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-modal-title"
        className="relative bg-white w-full max-w-lg rounded-[2rem] shadow-2xl p-6 mx-4 md:p-8 animate-in zoom-in-95 duration-200"
      >
        
        <div className="flex items-center justify-between mb-8">
           <h2 id="transaction-modal-title" className="text-2xl font-black text-slate-800 tracking-tight">
             Nova {isDespesa ? 'Despesa' : 'Receita'}
           </h2>
           <button onClick={onClose} className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800 flex items-center justify-center transition-colors">
              <i className="fa-solid fa-xmark"></i>
           </button>
        </div>

        <form onSubmit={handleSubmit(onSubmitForm)} className="space-y-5">
           
           <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Valor da Transação</label>
              <div className="relative flex items-center">
                 <span className={`absolute left-4 text-2xl font-black ${isDespesa ? 'text-red-400' : 'text-emerald-400'}`}>R$</span>
                 <input 
                   type="number" step="0.01" placeholder="0,00"
                   {...register('valor')}
                   className={`w-full bg-slate-50 border border-slate-200 rounded-2xl pl-16 pr-4 py-4 text-3xl font-black tracking-tighter outline-none transition-all ${isDespesa ? 'focus:border-red-400 focus:ring-4 focus:ring-red-100' : 'focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100'} ${errors.valor ? 'border-red-500' : ''}`}
                 />
              </div>
              {errors.valor && <p className="text-red-500 text-xs font-bold mt-1">{errors.valor.message}</p>}
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Descrição</label>
                 <input 
                   type="text" placeholder="Ex: Supermercado"
                   {...register('descricao')}
                   className={`w-full bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none transition-all font-bold text-slate-700 ${errors.descricao ? 'border-red-500 focus:ring-red-100' : 'focus:border-blue-400 focus:ring-4 focus:ring-blue-100'}`} 
                 />
                 {errors.descricao && <p className="text-red-500 text-xs font-bold mt-1">{errors.descricao.message}</p>}
              </div>
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Data</label>
                 <input 
                   type="date"
                   {...register('data')}
                   className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all font-bold text-slate-700" 
                 />
                 {errors.data && <p className="text-red-500 text-xs font-bold mt-1">{errors.data.message}</p>}
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Categoria</label>
                 <select {...register('categoria')} className={`w-full bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none font-bold text-slate-700 ${errors.categoria ? 'border-red-500' : 'focus:border-blue-400 focus:ring-4 focus:ring-blue-100'}`}>
                    <option value="" disabled>Selecione...</option>
                    {categorias.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.nome}</option>
                    ))}
                 </select>
                 {errors.categoria && <p className="text-red-500 text-xs font-bold mt-1">{errors.categoria.message}</p>}
              </div>
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{isDespesa ? 'Conta/Cartão' : 'Conta'}</label>
                 <select {...register('conta')} className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 font-bold text-slate-700">
                    <option value="" disabled>Selecione...</option>
                    {isDespesa && cartoes.length > 0 && (
                      <optgroup label="Cartões de Crédito">
                        {cartoes.map(c => (
                           <option key={c.id} value={c.id}>{c.nome}</option>
                        ))}
                      </optgroup>
                    )}
                    {(contas.length > 0 || !isDespesa) && (
                      <optgroup label="Contas Bancárias">
                        {contas.map(c => (
                           <option key={c.id} value={c.id}>{c.nome}</option>
                        ))}
                      </optgroup>
                    )}
                 </select>
                 {errors.conta && <p className="text-red-500 text-xs font-bold mt-1">{errors.conta.message}</p>}
              </div>
           </div>

           <div className="flex items-center justify-between bg-slate-50 border border-slate-100 p-4 rounded-2xl mt-4">
              <div>
                 <p className="font-bold text-slate-700">{isDespesa ? 'Já foi pago?' : 'Já foi recebido?'}</p>
                 <p className="text-xs text-slate-500">{isDespesa ? 'Debitado da conta' : 'Creditado na conta'}</p>
              </div>
              <button 
                type="button" 
                onClick={() => setValue('situacao', !isPagoRecebido)}
                className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors ${isPagoRecebido ? (isDespesa ? 'bg-red-500' : 'bg-emerald-500') : 'bg-slate-300'}`}
              >
                 <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${isPagoRecebido ? 'translate-x-8' : 'translate-x-1'}`} />
              </button>
           </div>

           <div className="flex items-center justify-between bg-slate-50 border border-slate-100 p-4 rounded-2xl mt-4">
              <div>
                 <p className="font-bold text-slate-700">Repetir todo mês?</p>
                 <p className="text-xs text-slate-500">Transação recorrente mensal</p>
              </div>
              <button 
                type="button" 
                onClick={() => setValue('recorrente', !isRecorrente)}
                className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors ${isRecorrente ? (isDespesa ? 'bg-red-500' : 'bg-emerald-500') : 'bg-slate-300'}`}
              >
                 <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${isRecorrente ? 'translate-x-8' : 'translate-x-1'}`} />
              </button>
           </div>

           <button 
             type="submit" 
             disabled={loading}
             className={`w-full py-4 mt-6 rounded-2xl font-black text-white text-lg transition-all shadow-lg shadow-current/20 hover:scale-[1.02] active:scale-[0.98] ${isDespesa ? 'bg-red-500' : 'bg-emerald-500'} ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
           >
             {loading ? <i className="fa-solid fa-circle-notch fa-spin"></i> : 'Confirmar Lançamento'}
           </button>
        </form>

      </div>
    </div>
  );
};
