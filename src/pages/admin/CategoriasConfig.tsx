import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { AdminRepository, CategoriaConfig } from '../../services/db/AdminRepository';

import { OrcamentoModal } from './OrcamentoModal';

export const CategoriasConfig = ({ hideHeader }: { hideHeader?: boolean }) => {
  const [categorias, setCategorias] = useState<CategoriaConfig[]>([]);
  const [loading, setLoading] = useState(true);

  // Estados do formulário base
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<'despesa'|'receita'>('despesa');
  const [corHex, setCorHex] = useState('#3b82f6');
  const [icone, setIcone] = useState('fa-tags');
  const [categoryToDelete, setCategoryToDelete] = useState<CategoriaConfig | null>(null);
  const [categoryToBudget, setCategoryToBudget] = useState<CategoriaConfig | null>(null);

  useEffect(() => {
    const unsubscribe = AdminRepository.listenCategorias((data) => {
      setCategorias(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome) return;
    
    await AdminRepository.salvarCategoria({
      id: '', // Firestore gera
      nome,
      tipo,
      corHex,
      icone,
      ativo: true
    });
    
    setNome('');
  };

  const handleToggle = async (id: string, ativo: boolean) => {
    await AdminRepository.toggleCategoriaStatus(id, !ativo);
  };

  const handleDelete = async (id: string) => {
    const item = categorias.find((categoria) => categoria.id === id) || null;
    setCategoryToDelete(item);
  };

  if (loading) {
    return <div className="p-8 text-slate-500 animate-pulse">Carregando Módulo Admin...</div>;
  }

  return (
    <div className={hideHeader ? "" : "p-8 max-w-4xl mx-auto"}>
      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        title="Excluir esta categoria?"
        description={categoryToDelete ? `Ao remover "${categoryToDelete.nome}", alguns lançamentos podem perder referência visual.` : ''}
        confirmLabel="Excluir categoria"
        tone="danger"
        onClose={() => setCategoryToDelete(null)}
        onConfirm={() => {
          if (!categoryToDelete) return;
          const categoryId = categoryToDelete.id;
          setCategoryToDelete(null);
          void AdminRepository.deleteCategoria(categoryId)
            .then(() => toast.success('Categoria excluída.'))
            .catch(() => toast.error('Não foi possível excluir a categoria.'));
        }}
      />
      {!hideHeader && (
        <div className="mb-8">
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Gestão de Categorias</h1>
          <p className="text-slate-500 mt-2">Os filtros e listas ativas no App de todos os usuários dependem do que estiver ativo aqui.</p>
        </div>
      )}

      <div id="tour-config-categorias-nova" className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-8">
        <h2 className="text-lg font-bold text-slate-700 mb-4">Nova Categoria</h2>
        <form onSubmit={handleSalvar} className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Nome</label>
            <input type="text" value={nome} onChange={e => setNome(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-blue-500" placeholder="Ex: Alimentação" />
          </div>
          <div className="w-[150px]">
             <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Ícone (FA)</label>
             <input type="text" value={icone} onChange={e => setIcone(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-blue-500" placeholder="fa-tags" />
          </div>
          <div className="w-[150px]">
             <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Tipo</label>
             <select
               value={tipo}
               onChange={(e) => setTipo(e.target.value as CategoriaConfig['tipo'])}
               className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none"
             >
               <option value="despesa">Despesa</option>
               <option value="receita">Receita</option>
             </select>
          </div>
          <div className="w-[100px]">
             <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Cor</label>
             <input type="color" value={corHex} onChange={e => setCorHex(e.target.value)} className="w-full h-[48px] rounded-xl cursor-pointer bg-slate-50 border border-slate-200 p-1" />
          </div>
          <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-[48px] px-8 rounded-xl transition-colors">
            Adicionar
          </button>
        </form>
      </div>

      <div id="tour-config-categorias-tabela" className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="p-4 text-xs font-bold text-slate-500 uppercase">Visual</th>
              <th className="p-4 text-xs font-bold text-slate-500 uppercase">Nome</th>
              <th className="p-4 text-xs font-bold text-slate-500 uppercase">Tipo</th>
              <th className="p-4 text-xs font-bold text-slate-500 uppercase">Status</th>
              <th className="p-4 text-xs font-bold text-slate-500 uppercase text-right">Ação</th>
            </tr>
          </thead>
          <tbody>
            {categorias.map(cat => (
              <tr key={cat.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                 <td className="p-4">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg text-white" style={{backgroundColor: cat.corHex}}>
                       <i className={`fa-solid ${cat.icone} text-xs`}></i>
                    </div>
                 </td>
                 <td className="p-4 font-bold text-slate-700">{cat.nome}</td>
                 <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${cat.tipo === 'despesa' ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                      {cat.tipo}
                    </span>
                 </td>
                 <td className="p-4">
                    <button 
                      onClick={() => handleToggle(cat.id, cat.ativo)}
                      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition ${cat.ativo ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100' : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'}`}
                    >
                      {cat.ativo ? 'Em uso' : 'Oculto'}
                    </button>
                 </td>
                 <td className="p-4 text-right">
                    <div className="flex justify-end gap-2">
                       <button 
                         id={cat.id === categorias[0]?.id ? "tour-config-categorias-orcamentos-btn" : undefined}
                         onClick={() => setCategoryToBudget(cat)} 
                         className="text-indigo-500 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                       >
                          Orçamentos
                       </button>
                       <button onClick={() => handleDelete(cat.id)} className="text-red-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors">
                          <i className="fa-solid fa-trash-can"></i>
                       </button>
                    </div>
                 </td>
              </tr>
            ))}
            {categorias.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-400">Nenhuma categoria cadastrada.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <OrcamentoModal
        isOpen={Boolean(categoryToBudget)}
        onClose={() => setCategoryToBudget(null)}
        categoriaId={categoryToBudget?.id || ''}
        categoriaNome={categoryToBudget?.nome || ''}
        corHex={categoryToBudget?.corHex || '#3b82f6'}
      />
    </div>
  );
};
