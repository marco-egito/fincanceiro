import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Orcamento, OrcamentosRepository } from '../../services/db/OrcamentosRepository';
import { FamilyMember, FamilyRepository } from '../../services/db/FamilyRepository';
import toast from 'react-hot-toast';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categoriaId: string;
  categoriaNome: string;
  corHex: string;
}

export const OrcamentoModal = ({ isOpen, onClose, categoriaId, categoriaNome, corHex }: Props) => {
  const { currentUser } = useAuth();
  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([]);
  const [membros, setMembros] = useState<FamilyMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [valorStr, setValorStr] = useState('');
  const [escopo, setEscopo] = useState<'familiar' | 'individual' | 'usuarios_especificos'>('familiar');
  const [usuariosSelecionados, setUsuariosSelecionados] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    
    setLoading(true);
    const orcRepo = new OrcamentosRepository(currentUser.uid);
    const famRepo = new FamilyRepository(currentUser.uid);

    // Fetch family members
    famRepo.getConnectedMembersDetails().then((data) => {
      setMembros(data.filter(m => m.status !== 'pendente'));
    });

    // Fetch all budgets for this user (they will be filtered by categoriaId locally)
    const unsubOrc = orcRepo.listenOrcamentos([currentUser.uid], (data) => {
      const categoryBudgets = data.filter(o => o.categoriaId === categoriaId);
      setOrcamentos(categoryBudgets);
      setLoading(false);
    });

    return () => {
      unsubOrc();
    };
  }, [isOpen, currentUser, categoriaId]);

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const valorNum = parseFloat(valorStr.replace(/\./g, '').replace(',', '.'));
    if (isNaN(valorNum) || valorNum <= 0) {
      toast.error('Informe um valor válido.');
      return;
    }

    if (escopo === 'usuarios_especificos' && usuariosSelecionados.length === 0) {
      toast.error('Selecione ao menos um usuário.');
      return;
    }

    setSubmitting(true);
    try {
      const repo = new OrcamentosRepository(currentUser.uid);
      await repo.salvarOrcamento({
        categoriaId,
        valor: valorNum,
        escopo,
        ownerId: currentUser.uid,
        usuariosPermitidos: escopo === 'usuarios_especificos' ? usuariosSelecionados : [],
      });
      
      toast.success('Orçamento salvo com sucesso!');
      setValorStr('');
      setEscopo('familiar');
      setUsuariosSelecionados([]);
    } catch (err) {
      console.error(err);
      toast.error('Erro ao salvar orçamento.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExcluir = async (id: string) => {
    if (!currentUser) return;
    try {
      const repo = new OrcamentosRepository(currentUser.uid);
      await repo.deleteOrcamento(id);
      toast.success('Orçamento excluído.');
    } catch (err) {
      toast.error('Erro ao excluir orçamento.');
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1100] transition-opacity" onClick={onClose} />
      <div className="fixed inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 bg-white rounded-3xl z-[1110] shadow-2xl flex flex-col w-full md:w-[600px] max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-300">
        
        <div className="p-6 border-b border-slate-100 flex items-center justify-between shadow-sm relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl shadow-inner" style={{ backgroundColor: corHex }}>
              <i className="fa-solid fa-bullseye"></i>
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800">Limites: {categoriaNome}</h2>
              <p className="text-xs font-bold text-slate-400">Defina tetos de gastos para esta categoria.</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-100 text-slate-400 transition-colors">
            <i className="fa-solid fa-times text-lg"></i>
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6 bg-slate-50">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 mb-6">
            <h3 className="text-sm font-black text-slate-700 mb-4">Novo Orçamento</h3>
            <form onSubmit={handleSalvar} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Valor Mensal (R$)</label>
                  <input
                    type="text"
                    value={valorStr}
                    onChange={(e) => setValorStr(e.target.value)}
                    placeholder="0,00"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Público Alvo (Escopo)</label>
                  <select
                    value={escopo}
                    onChange={(e) => setEscopo(e.target.value as Orcamento['escopo'])}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-blue-500 font-bold text-slate-700"
                  >
                    <option value="familiar">Todos (Familiar)</option>
                    <option value="individual">Apenas Meu (Individual)</option>
                    <option value="usuarios_especificos">Específico</option>
                  </select>
                </div>
              </div>

              {escopo === 'usuarios_especificos' && membros.length > 0 && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-3">Selecione os membros</label>
                  <div className="flex flex-wrap gap-2">
                    {membros.map(m => {
                      const isSelected = usuariosSelecionados.includes(m.uid);
                      return (
                        <button
                          key={m.uid}
                          type="button"
                          onClick={() => {
                            if (isSelected) setUsuariosSelecionados(curr => curr.filter(id => id !== m.uid));
                            else setUsuariosSelecionados(curr => [...curr, m.uid]);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${isSelected ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}
                        >
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !valorStr}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold py-3 rounded-xl transition-colors shadow-md mt-2"
              >
                {submitting ? 'Salvando...' : 'Adicionar Orçamento'}
              </button>
            </form>
          </div>

          <h3 className="text-sm font-black text-slate-700 mb-4">Orçamentos Ativos</h3>
          
          {loading ? (
             <div className="text-center p-8 text-slate-400 font-bold animate-pulse">Carregando...</div>
          ) : orcamentos.length === 0 ? (
             <div className="text-center p-8 text-slate-400 font-bold border-2 border-dashed border-slate-200 rounded-2xl">Nenhum limite definido.</div>
          ) : (
            <div className="space-y-3">
              {orcamentos.map(orc => (
                <div key={orc.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shadow-inner ${orc.escopo === 'familiar' ? 'bg-indigo-100 text-indigo-600' : orc.escopo === 'individual' ? 'bg-amber-100 text-amber-600' : 'bg-pink-100 text-pink-600'}`}>
                      <i className={`fa-solid ${orc.escopo === 'familiar' ? 'fa-users' : orc.escopo === 'individual' ? 'fa-user' : 'fa-user-tag'}`}></i>
                    </div>
                    <div>
                      <p className="font-black text-slate-800">R$ {orc.valor.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                        {orc.escopo === 'familiar' ? 'Lim. Familiar' : orc.escopo === 'individual' ? 'Lim. Pessoal' : 'Lim. Restrito'}
                      </p>
                    </div>
                  </div>
                  <button onClick={() => handleExcluir(orc.id!)} className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-300 hover:text-red-500 hover:bg-red-50 transition-colors">
                    <i className="fa-solid fa-trash-can"></i>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
