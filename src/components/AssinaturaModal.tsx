import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { AssinaturasRepository, Assinatura } from '../services/db/AssinaturasRepository';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import toast from 'react-hot-toast';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  assinaturaToEdit?: Assinatura;
}

export const AssinaturaModal = ({ isOpen, onClose, assinaturaToEdit }: Props) => {
  const { currentUser } = useAuth();
  const dialogRef = useDialogAccessibility(isOpen, onClose);
  
  const [descricao, setDescricao] = useState('');
  const [valorBase, setValorBase] = useState('');
  const [tipoValor, setTipoValor] = useState<'fixo' | 'variavel'>('fixo');
  const [diaVencimento, setDiaVencimento] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [status, setStatus] = useState<'ativa' | 'pausada'>('ativa');
  const [loading, setLoading] = useState(false);
  const [categorias, setCategorias] = useState<CategoriaConfig[]>([]);

  useEffect(() => {
    const unsubCategorias = AdminRepository.listenCategorias((data) => {
      setCategorias(data.filter((c) => c.ativo && c.tipo === 'despesa'));
    });
    return () => unsubCategorias();
  }, []);

  useEffect(() => {
    if (isOpen) {
      if (assinaturaToEdit) {
        setDescricao(assinaturaToEdit.descricao);
        setValorBase(assinaturaToEdit.valorBase.toString());
        setTipoValor(assinaturaToEdit.tipoValor);
        setDiaVencimento(assinaturaToEdit.diaVencimento.toString());
        setCategoriaId(assinaturaToEdit.categoriaId);
        setStatus(assinaturaToEdit.status);
      } else {
        setDescricao('');
        setValorBase('');
        setTipoValor('fixo');
        setDiaVencimento('');
        setCategoriaId('');
        setStatus('ativa');
      }
    }
  }, [isOpen, assinaturaToEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    
    if (!descricao || !valorBase || !diaVencimento || !categoriaId) {
      toast.error('Preencha todos os campos obrigatórios.');
      return;
    }

    setLoading(true);
    try {
      const repo = new AssinaturasRepository(currentUser.uid);
      const dia = parseInt(diaVencimento, 10);
      
      const dataToSave = {
        descricao,
        valorBase: parseFloat(valorBase.replace(',', '.')),
        tipoValor,
        diaVencimento: dia < 1 ? 1 : dia > 31 ? 31 : dia,
        categoriaId,
        status,
      };

      if (assinaturaToEdit) {
        await repo.updateAssinatura(assinaturaToEdit.id, dataToSave);
        toast.success('Assinatura atualizada!');
      } else {
        await repo.addAssinatura(dataToSave);
        toast.success('Assinatura criada com sucesso!');
      }
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao salvar assinatura.');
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
        className="fixed inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 bg-white rounded-3xl z-[1110] shadow-2xl flex flex-col md:w-[90vw] md:max-w-lg md:max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-300"
      >
        <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 shadow-inner">
              <i className="fa-solid fa-repeat"></i>
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight">
                {assinaturaToEdit ? 'Editar Assinatura' : 'Nova Assinatura'}
              </h2>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Contas fixas e recorrentes</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-200 text-slate-400 transition-colors">
            <i className="fa-solid fa-times"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-auto p-6 flex flex-col gap-5">
          <div>
            <label className="block text-xs font-black text-slate-500 uppercase tracking-wider mb-2">Descrição da Conta</label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Aluguel, Netflix, Conta de Luz..."
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-slate-500 uppercase tracking-wider mb-2">Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                value={valorBase}
                onChange={(e) => setValorBase(e.target.value)}
                placeholder="0.00"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-500 uppercase tracking-wider mb-2">Dia Vencimento</label>
              <input
                type="number"
                min="1"
                max="31"
                value={diaVencimento}
                onChange={(e) => setDiaVencimento(e.target.value)}
                placeholder="Ex: 15"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all"
              />
            </div>
          </div>

          <div className="bg-orange-50/50 p-4 rounded-xl border border-orange-100">
            <label className="block text-xs font-black text-orange-800 uppercase tracking-wider mb-3">Como é cobrado?</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={tipoValor === 'fixo'}
                  onChange={() => setTipoValor('fixo')}
                  className="w-4 h-4 text-orange-500 focus:ring-orange-500"
                />
                <span className="text-sm font-bold text-slate-700">Valor Fixo (Ex: Netflix)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={tipoValor === 'variavel'}
                  onChange={() => setTipoValor('variavel')}
                  className="w-4 h-4 text-orange-500 focus:ring-orange-500"
                />
                <span className="text-sm font-bold text-slate-700">Variável (Ex: Luz)</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-500 uppercase tracking-wider mb-2">Categoria</label>
            <select
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all"
            >
              <option value="">Selecione uma categoria...</option>
              {categorias.map(c => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </div>

          {assinaturaToEdit && (
             <div>
                <label className="block text-xs font-black text-slate-500 uppercase tracking-wider mb-2">Status do Contrato</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'ativa' | 'pausada')}
                  className={`w-full px-4 py-3 border rounded-xl text-sm font-bold outline-none transition-all ${status === 'ativa' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-100 border-slate-200 text-slate-600'}`}
                >
                  <option value="ativa">Ativa (Cobrando Mês a Mês)</option>
                  <option value="pausada">Pausada (Não gera cobrança)</option>
                </select>
             </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-4 rounded-xl shadow-xl shadow-slate-200 transition-all disabled:opacity-50"
          >
            {loading ? <i className="fa-solid fa-spinner fa-spin"></i> : assinaturaToEdit ? 'Salvar Alterações' : 'Cadastrar Assinatura'}
          </button>
        </form>
      </div>
    </>
  );
};
