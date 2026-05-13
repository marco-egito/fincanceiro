import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { CaixinhasRepository, Caixinha } from '../services/db/CaixinhasRepository';
import { ConfirmDialog } from '../components/ConfirmDialog';

import toast from 'react-hot-toast';
import { compareIsoDates, todayIsoDate } from '../utils/date';

export const Caixinhas = () => {
  const { currentUser } = useAuth();
  const [caixinhas, setCaixinhas] = useState<Caixinha[]>([]);
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [valorMeta, setValorMeta] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [prazo, setPrazo] = useState('');
  const [cor, setCor] = useState('#3b82f6');
  const [icone, setIcone] = useState('fa-bullseye');
  const [caixinhaToDelete, setCaixinhaToDelete] = useState<Caixinha | null>(null);

  const iconesOptions = [
    'fa-bullseye', 'fa-plane', 'fa-car', 'fa-house-chimney', 
    'fa-graduation-cap', 'fa-heart', 'fa-piggy-bank', 'fa-laptop',
    'fa-ring', 'fa-umbrella-beach', 'fa-gamepad'
  ];

  useEffect(() => {
    if (!currentUser) return;

    // Load Caixinhas
    const caixinhaRepo = new CaixinhasRepository(currentUser.uid);
    const unsubCaixinhas = caixinhaRepo.listenCaixinhas((data) => {
      setCaixinhas(data);
    });

    return () => {
      unsubCaixinhas();
    };
  }, [currentUser]);

  const openNewModal = () => {
    setEditId('');
    setTitulo('');
    setValorMeta('');
    // prefill arrays
    const today = todayIsoDate();
    setDataInicio(today);
    setPrazo(today);
    setCor('#3b82f6');
    setIcone('fa-bullseye');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    
    if (compareIsoDates(prazo, dataInicio) < 0) {
      toast.error('A data do prazo deve ser posterior à data de início.');
      return;
    }

    const payload = {
      titulo,
      valorMeta: Number(valorMeta),
      valorAtual: 0,
      dataInicio,
      prazo,
      cor,
      icone
    };

    const repo = new CaixinhasRepository(currentUser.uid);
    
    try {
      if (editId) {
        await repo.updateCaixinha(editId, payload);
        toast.success('Meta atualizada!');
      } else {
        await repo.addCaixinha(payload);
        toast.success('Meta criada com sucesso!');
      }
      setIsModalOpen(false);
    } catch (err) {
      toast.error('Erro ao salvar a meta.');
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const item = caixinhas.find((caixinha) => caixinha.id === id) || null;
    setCaixinhaToDelete(item);
  };

  const openEditModal = (c: Caixinha) => {
    setEditId(c.id || '');
    setTitulo(c.titulo);
    setValorMeta(c.valorMeta.toString());
    setDataInicio(c.dataInicio);
    setPrazo(c.prazo);
    setCor(c.cor || '#3b82f6');
    setIcone(c.icone || 'fa-bullseye');
    setIsModalOpen(true);
  };

  const formatCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <div className="animate-fade-in space-y-6">
      <ConfirmDialog
        open={Boolean(caixinhaToDelete)}
        title="Excluir esta meta?"
        description={caixinhaToDelete ? `A meta "${caixinhaToDelete.titulo}" será removida da sua lista.` : ''}
        confirmLabel="Excluir meta"
        tone="danger"
        onClose={() => setCaixinhaToDelete(null)}
        onConfirm={() => {
          if (!currentUser || !caixinhaToDelete?.id) return;
          const itemId = caixinhaToDelete.id;
          setCaixinhaToDelete(null);
          void new CaixinhasRepository(currentUser.uid)
            .deleteCaixinha(itemId)
            .then(() => toast.success('Meta excluída!'))
            .catch(() => toast.error('Erro ao excluir meta.'));
        }}
      />
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-slate-800 flex items-center gap-2">
            <i className="fas fa-bullseye text-blue-500"></i> Metas de Economia
          </h2>
          <p className="text-slate-500 font-medium text-sm">Organize seus objetivos financeiros e acompanhe seu progresso.</p>
        </div>
        <button 
          onClick={openNewModal}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl shadow-lg shadow-blue-200 transition-all transform hover:-translate-y-0.5 flex items-center gap-2"
        >
          <i className="fas fa-plus"></i> Nova Meta
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {caixinhas.length === 0 && (
          <div className="col-span-full bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center text-slate-400">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm border border-slate-100">
              <i className="fas fa-box-open text-3xl text-blue-300"></i>
            </div>
            <h3 className="text-lg font-bold text-slate-600 mb-2">Nenhuma caixinha criada ainda.</h3>
            <p className="text-sm max-w-md mx-auto">Crie sua primeira meta financeira para organizar aquela viagem ou a reserva de emergência.</p>
            <button onClick={openNewModal} className="mt-6 text-blue-600 hover:text-blue-800 font-bold decoration-2 underline underline-offset-4">Criar agora</button>
          </div>
        )}

        {caixinhas.map(c => {
          const progresso = c.valorMeta > 0 ? Math.min((c.valorAtual / c.valorMeta) * 100, 100) : 0;
          
          return (
            <div key={c.id} onClick={() => openEditModal(c)} className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-all cursor-pointer group relative overflow-hidden flex flex-col">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={(e) => handleDelete(c.id!, e)} 
                  className="w-8 h-8 flex items-center justify-center bg-red-50 text-red-500 rounded-full hover:bg-red-500 hover:text-white transition-colors"
                >
                  <i className="fas fa-trash text-sm"></i>
                </button>
              </div>

              <div className="flex items-center gap-4 mb-6">
                <div 
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl text-white shadow-md transform group-hover:scale-110 transition-transform"
                  style={{ backgroundColor: c.cor || '#3b82f6' }}
                >
                  <i className={`fas ${c.icone}`}></i>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-lg leading-tight">{c.titulo}</h3>
                  <p className="text-xs text-slate-400 font-medium">Até {new Date(c.prazo).toLocaleDateString('pt-BR')}</p>
                </div>
              </div>

              <div className="flex-1">
                <div className="flex justify-between items-end mb-2">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Acumulado</p>
                    <p className="font-black text-slate-700">{formatCurrency(c.valorAtual)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Meta</p>
                    <p className="font-bold text-slate-500 text-sm">{formatCurrency(c.valorMeta)}</p>
                  </div>
                </div>

                <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden mt-1 mb-2 relative">
                  <div 
                    className="h-full rounded-full transition-all duration-1000 ease-out" 
                    style={{ width: `${progresso}%`, backgroundColor: c.cor || '#3b82f6' }}
                  ></div>
                </div>
                <div className="text-right text-xs font-bold text-slate-500">
                  {progresso.toFixed(1)}% <span className="font-medium text-slate-400">concluído</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* FORM MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-slide-up relative">
            <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
               <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                 <i className="fas fa-box-open text-blue-500"></i> {editId ? 'Editar Meta' : 'Nova Meta de Economia'}
               </h3>
               <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 bg-white p-2 rounded-full shadow-sm">
                 <i className="fas fa-times"></i>
               </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">O que você está planejando?</label>
                <input 
                  type="text" 
                  value={titulo} 
                  onChange={(e) => setTitulo(e.target.value)} 
                  required 
                  placeholder="Ex: Viagem para o Japão" 
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all outline-none" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Valor Necessário (R$)</label>
                <input 
                  type="number" 
                  step="0.01"
                  value={valorMeta} 
                  onChange={(e) => setValorMeta(e.target.value)} 
                  required 
                  placeholder="0,00" 
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all outline-none" 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Data de Início</label>
                  <input 
                    type="date" 
                    value={dataInicio} 
                    onChange={(e) => setDataInicio(e.target.value)} 
                    required 
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 text-sm font-bold focus:ring-2 focus:ring-blue-100 outline-none" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Prazo</label>
                  <input 
                    type="date" 
                    value={prazo} 
                    onChange={(e) => setPrazo(e.target.value)} 
                    required 
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 text-sm font-bold focus:ring-2 focus:ring-blue-100 outline-none" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Identidade Visual</label>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex gap-2 items-center bg-slate-50 p-2 rounded-xl border border-slate-200">
                    <input type="color" value={cor} onChange={e => setCor(e.target.value)} className="w-10 h-10 rounded cursor-pointer border-0 p-0" />
                    <span className="text-xs font-bold text-slate-500">Cor</span>
                  </div>
                  <div className="relative">
                    <select value={icone} onChange={e => setIcone(e.target.value)} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-bold focus:ring-2 focus:ring-blue-100 outline-none appearance-none pl-10">
                      {iconesOptions.map(ico => <option key={ico} value={ico}>{ico.split('-').slice(1).join(' ')}</option>)}
                    </select>
                    <i className={`fas ${icone} absolute left-3.5 top-3.5 text-slate-400`}></i>
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-2 border-t border-slate-100 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-3 font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors">Cancelar</button>
                <button type="submit" className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-200 transition-all transform hover:scale-[1.02]">
                  {editId ? 'Salvar Alterações' : 'Criar Meta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
