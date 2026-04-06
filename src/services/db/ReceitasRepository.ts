import { collection, doc, query, where, orderBy, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

export interface Receita {
  id?: string;
  userId: string;
  descricao: string;
  valor: number;
  data: string;
  categoriaId: string;
  categoria?: string; 
  contaId?: string;
  conta?: string;
  nomeConta?: string;
  recebido: boolean;
}

export class ReceitasRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar as Receitas.');
    this.userId = userId;
  }

  // Ref de subcoleção LEGADA (Raiz do BD)
  private get collectionRef() {
    return collection(db, 'receitas');
  }

  listenReceitas(start: string, end: string, userIds: string[], callback: (data: Receita[]) => void) {
    let qOps: any[] = [where('userId', 'in', userIds)];
    
    if (start !== 'all' && end !== 'all') {
       qOps.push(where('data', '>=', start));
       qOps.push(where('data', '<=', end));
    }
    
    qOps.push(orderBy('data', 'desc'));

    const q = query(this.collectionRef, ...qOps);

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Receita);
      callback(data);
    });
  }

  async addReceita(receita: Partial<Receita>) {
    const newDoc = doc(this.collectionRef);
    const batch = writeBatch(db);

    batch.set(newDoc, {
      ...receita,
      userId: this.userId,
      valor: Number(receita.valor),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return newDoc.id;
  }

  async deleteReceita(id: string) {
     const { deleteDoc } = await import('firebase/firestore');
     const docRef = doc(db, 'receitas', id);
     await deleteDoc(docRef);
  }
}
