import { collection, doc, query, where, orderBy, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';

export interface Despesa {
  id?: string;
  userId: string;
  descricao: string;
  valor: number;
  data: string;
  categoriaId: string;
  categoria?: string; // backwards compatibility
  cartaoId?: string;
  nomeCartao?: string;
  formaPagamento?: string;
  pago: boolean;
  status?: string; // backwards compatibility 'pago' | 'pendente'
  parcelaAtual?: number;
  totalParcelas?: number;
  compraId?: string;
}

export class DespesasRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar as Despesas.');
    this.userId = userId;
  }

  // Ref de subcoleção LEGADA (Raiz do BD)
  private get collectionRef() {
    return collection(db, 'despesas');
  }

  listenDespesas(start: string, end: string, userIds: string[], callback: (data: Despesa[]) => void) {
    let qOps: any[] = [where('userId', 'in', userIds)];
    
    if (start !== 'all' && end !== 'all') {
       qOps.push(where('data', '>=', start));
       qOps.push(where('data', '<=', end));
    }
    
    qOps.push(orderBy('data', 'desc'));

    const q = query(this.collectionRef, ...qOps);

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Despesa);
      callback(data);
    });
  }

  async addDespesa(despesa: Partial<Despesa>) {
    const newDoc = doc(this.collectionRef);
    const batch = writeBatch(db);

    batch.set(newDoc, {
      ...despesa,
      userId: this.userId,
      valor: Number(despesa.valor),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return newDoc.id;
  }

  async deleteDespesa(id: string) {
     const docRef = doc(db, 'despesas', id);
     // Ideally check for compraId here for cascata if needed... 
     // For now just allow direct deletion.
     const { deleteDoc } = await import('firebase/firestore');
     await deleteDoc(docRef);
  }

  // Novo método usando Firebase Functions para Exclusão Transacional em Cascata
  async deleteCascataBackend(compraId: string) {
    const functions = getFunctions();
    const excluirEmLote = httpsCallable(functions, 'gerenciarExclusaoCascata');
    
    const result = await excluirEmLote({ compraId, workspaceId: this.userId });
    return result;
  }
}
