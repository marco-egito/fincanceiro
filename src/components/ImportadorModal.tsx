import { useState, useEffect } from 'react';
import { db } from '../services/firebase';
import { doc, collection, serverTimestamp, getDocs, query, where, documentId } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { ContasRepository, ContaBancaria } from '../services/db/ContasRepository';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { toast } from 'react-hot-toast';
import { TransacaoImportada } from '../utils/ofxParser';
import { commitInChunks } from '../utils/firestoreBatch';
import { buildImportRegistryId } from '../utils/importIdentity';

type ImportMapConfig = {
  tipo: 'despesa' | 'receita';
  categoriaId: string;
  ignorar: boolean;
};

interface Props {
  transacoes: TransacaoImportada[];
  onClose: () => void;
  onImportComplete: (result: { importedCount: number; duplicateCount: number }) => void;
}

export const ImportadorModal = ({ transacoes, onClose, onImportComplete }: Props) => {
  const { currentUser } = useAuth();
  
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [categorias, setCategorias] = useState<CategoriaConfig[]>([]);
  
  const [contaSelecionada, setContaSelecionada] = useState<string>('');
  
  const [mapas, setMapas] = useState<Record<string, ImportMapConfig>>(() => {
     const init: Record<string, ImportMapConfig> = {};
     transacoes.forEach(t => {
        init[t.id] = { tipo: t.valor < 0 ? 'despesa' : 'receita', categoriaId: '', ignorar: false };
     });
     return init;
  });
  
  const [saving, setSaving] = useState(false);

  const findExistingRegistryIds = async (registryIds: string[]): Promise<Set<string>> => {
     const existingIds = new Set<string>();
     const chunkSize = 30;

     for (let index = 0; index < registryIds.length; index += chunkSize) {
        const chunk = registryIds.slice(index, index + chunkSize);
        const snapshot = await getDocs(
          query(collection(db, 'import_registry'), where(documentId(), 'in', chunk))
        );

        snapshot.forEach((docSnapshot) => {
          existingIds.add(docSnapshot.id);
        });
     }

     return existingIds;
  };

  useEffect(() => {
     if(!currentUser) return;
     const rc = new ContasRepository(currentUser.uid);
     const u1 = rc.listenContas(setContas);
     const u2 = AdminRepository.listenCategorias((data) => {
        setCategorias(data.filter(c => c.ativo !== false));
     });
     return () => { u1(); u2(); }
  }, [currentUser]);

  const handleUpdateMapa = <K extends keyof ImportMapConfig>(
    id: string,
    field: K,
    value: ImportMapConfig[K]
  ) => {
     setMapas(prev => ({...prev, [id]: { ...prev[id], [field]: value }}));
  };

  const handleSalvarTudo = async () => {
      if(!contaSelecionada) {
         toast.error("Selecione a Conta Bancária de destino primeiro!");
         return;
      }
      
      const docsToPersist: Array<{
        collectionName: 'despesas' | 'receitas';
        data: Record<string, unknown>;
        registryId: string;
        registryData: Record<string, unknown>;
      }> = [];
      
      for(const t of transacoes) {
         const config = mapas[t.id];
         if(config.ignorar) continue;
         if(!config.categoriaId) {
             toast.error(`A transação "${t.descricao}" está sem categoria! Selecione para prosseguir ou marque como "Ignorar".`);
             return;
         }
         
         const colName = config.tipo === 'despesa' ? 'despesas' : 'receitas';
         const registryId = buildImportRegistryId(currentUser!.uid, contaSelecionada, t.id);
         const dados: Record<string, unknown> = {
             userId: currentUser!.uid,
             descricao: t.descricao,
             valor: Math.abs(t.valor),
             data: t.data,
             categoriaId: config.categoriaId,
             contaId: contaSelecionada,
             importFingerprint: t.id,
             importSourceType: t.origem,
             importSourceRecordKey: t.sourceRecordKey,
             externalTransactionId: t.externalId ?? null,
             importedAt: serverTimestamp(),
             createdAt: serverTimestamp(),
          };
         
         if(config.tipo === 'despesa') {
           dados.status = 'pago';
           dados.pago = true;
         }
         if(config.tipo === 'receita') dados.recebido = true;
         
         docsToPersist.push({
           collectionName: colName,
           data: dados,
           registryId,
           registryData: {
             userId: currentUser!.uid,
             contaId: contaSelecionada,
             fingerprint: t.id,
             sourceType: t.origem,
             sourceRecordKey: t.sourceRecordKey,
             externalTransactionId: t.externalId ?? null,
             transactionDate: t.data,
             transactionAmount: Math.abs(t.valor),
             transactionDescription: t.descricao,
             importedAs: config.tipo,
             createdAt: serverTimestamp(),
           },
         });
      }
      
      if(docsToPersist.length === 0) {
         toast.error("Nenhuma transação selecionada para importação.");
         return;
      }
      
      setSaving(true);
      try {
         const existingRegistryIds = await findExistingRegistryIds(
           docsToPersist.map((item) => item.registryId)
         );
         const docsToImport = docsToPersist.filter(
           (item) => !existingRegistryIds.has(item.registryId)
         );
         const duplicateCount = docsToPersist.length - docsToImport.length;

         if (docsToImport.length === 0) {
           toast('Todas as transações selecionadas já foram importadas anteriormente.');
           setSaving(false);
           return;
         }

         await commitInChunks(db, docsToImport, (batch, item) => {
           const docRef = doc(collection(db, item.collectionName));
           batch.set(docRef, item.data);
           batch.set(doc(db, 'import_registry', item.registryId), item.registryData);
         }, 200);
         onImportComplete({
           importedCount: docsToImport.length,
           duplicateCount,
         });
      } catch(err) {
         toast.error("Erro ao transacionar lote. Tente novamente.");
      }
      setSaving(false);
  };

  return (
    <div className="modal-overlay open z-[100]" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-content border-l-4 border-blue-500 max-w-6xl h-[90vh] flex flex-col p-0 overflow-hidden bg-white rounded-3xl shadow-2xl relative" onClick={e => e.stopPropagation()}>
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white shadow-sm z-10">
           <div>
              <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                 <i className="fas fa-file-invoice text-blue-500"></i> Importar Extrato (OFX/CSV)
              </h2>
              <p className="text-xs font-bold text-slate-400 mt-1">Classifique as categorias de cada lançamento bancário para injetá-las no fluxo.</p>
           </div>
           <button onClick={onClose} className="w-10 h-10 bg-slate-100 text-slate-500 rounded-full hover:bg-slate-200 transition-colors flex items-center justify-center">
              <i className="fas fa-times text-lg"></i>
           </button>
        </div>
        
        <div className="p-5 bg-gradient-to-b from-slate-50 to-white border-b border-slate-100 flex gap-4 items-end shadow-sm z-10">
           <div className="flex-1 max-w-sm">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Conta de Destino / Origem</label>
              <select value={contaSelecionada} onChange={e => setContaSelecionada(e.target.value)} className="w-full p-3 bg-white border-2 border-slate-200 rounded-xl font-bold cursor-pointer outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-500 text-slate-700 transition-all">
                 <option value="">-- Selecione a Conta Bancária vinculada --</option>
                 {contas.map(c => <option key={c.id} value={c.id}>{c.nome} ({c.banco})</option>)}
              </select>
           </div>
           <div className="text-xs text-slate-500 max-w-md hidden lg:block border-l-2 border-yellow-200 pl-4 bg-yellow-50/50 p-2 rounded-lg">
              <p><i className="fas fa-lightbulb text-yellow-500 mr-1"></i> Linhas marcadas como <strong className="text-slate-800 font-black">"Ignorar"</strong> não serão salvas (Ex: transferências duplicadas de Pix).</p>
           </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-50 p-6 relative">
           <table className="w-full text-left bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <thead className="sticky top-0 bg-white shadow-[0_4px_6px_-1px_rgba(0,0,0,0.05)] z-20">
                 <tr className="text-slate-400 text-[10px] uppercase font-black tracking-widest">
                    <th className="p-4 border-b border-slate-100">Data</th>
                    <th className="p-4 border-b border-slate-100">Histórico / Descrição</th>
                    <th className="p-4 border-b border-slate-100 text-right">Valor R$</th>
                    <th className="p-4 border-b border-slate-100">Classificação</th>
                    <th className="p-4 border-b border-slate-100">Categoria do Fluxo</th>
                 </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {transacoes.map(t => {
                   const config = mapas[t.id];
                   const corValor = t.valor < 0 ? 'text-red-600' : 'text-emerald-600';
                   return (
                      <tr key={t.id} className={`${config.ignorar ? 'opacity-40 grayscale bg-slate-50 relative' : 'hover:bg-slate-50 bg-white transition-colors'}`}>
                         <td className="p-4 text-xs font-mono font-bold text-slate-500 text-center w-24">
                           <span className="bg-slate-100 px-2 py-1 rounded-md">{t.data.split('-').reverse().join('/')}</span>
                         </td>
                         <td className="p-4 text-xs font-bold text-slate-700">{t.descricao.substring(0, 80)}</td>
                         <td className={`p-4 text-sm font-black text-right min-w-[120px] ${corValor}`}>{Math.abs(t.valor).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</td>
                         <td className="p-4 w-60">
                            <div className="flex bg-slate-100 p-1 rounded-xl w-max shadow-inner">
                               <button onClick={() => handleUpdateMapa(t.id, 'tipo', 'despesa')} className={`px-4 py-1.5 text-[10px] uppercase font-black rounded-lg transition-all ${config.tipo==='despesa'&&!config.ignorar?'bg-red-500 text-white shadow-md':'text-slate-400 hover:text-red-400'} ${config.ignorar?'pointer-events-none':''}`}>Despesa</button>
                               <button onClick={() => handleUpdateMapa(t.id, 'tipo', 'receita')} className={`px-4 py-1.5 text-[10px] uppercase font-black rounded-lg transition-all ${config.tipo==='receita'&&!config.ignorar?'bg-emerald-500 text-white shadow-md':'text-slate-400 hover:text-emerald-400'} ${config.ignorar?'pointer-events-none':''}`}>Receita</button>
                               <button onClick={() => handleUpdateMapa(t.id, 'ignorar', !config.ignorar)} className={`px-4 py-1.5 text-[10px] uppercase font-black rounded-lg transition-all border-l border-slate-200 ml-1 ${config.ignorar?'bg-slate-700 text-white shadow-md':'text-slate-400 hover:text-slate-600'}`}>{config.ignorar ? 'Ignorado' : 'Ignorar'}</button>
                            </div>
                         </td>
                         <td className="p-4 w-72">
                            <select 
                               disabled={config.ignorar}
                               value={config.categoriaId} 
                               onChange={e => handleUpdateMapa(t.id, 'categoriaId', e.target.value)} 
                               className="w-full text-xs p-3 bg-white border-2 border-slate-100 font-bold text-slate-700 rounded-xl outline-none cursor-pointer focus:ring-4 focus:ring-blue-50 focus:border-blue-400 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50 transition-all">
                               <option value="">-- Categoria --</option>
                               {categorias.filter(c => c.tipo === config.tipo).map(c => (
                                 <option key={c.id} value={c.id}>{c.nome}</option>
                               ))}
                            </select>
                         </td>
                      </tr>
                   )
                })}
              </tbody>
           </table>
        </div>

        <div className="p-6 bg-white border-t border-slate-100 flex justify-between items-center z-20 shadow-[0_-15px_30px_-15px_rgba(0,0,0,0.1)]">
           <div className="flex flex-col">
              <span className="text-[10px] uppercase font-black text-slate-400 tracking-widest">Resumo Operacional</span>
              <p className="text-slate-500 text-sm font-bold"><span className="text-blue-600 font-black text-xl">{transacoes.filter(t => !mapas[t.id].ignorar).length}</span> transações selecionadas prontas para injetar.</p>
           </div>
           
           <div className="flex items-center gap-4">
              <button onClick={onClose} disabled={saving} className="px-6 py-4 text-slate-400 font-bold hover:bg-slate-50 rounded-2xl transition-colors">Cancelar Importação</button>
              <button onClick={handleSalvarTudo} disabled={saving} className="px-10 py-4 bg-blue-600 hover:bg-blue-700 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-blue-200 disabled:opacity-50 transition-all flex items-center gap-3 transform hover:-translate-y-0.5">
                 {saving ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-check-double text-lg"></i>} Injetar Dados Verificados
              </button>
           </div>
        </div>
      </div>
    </div>
  )
}
