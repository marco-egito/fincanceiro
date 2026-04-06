import { collection, doc, query, where, orderBy, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

export interface Investimento {
  id?: string;
  userId: string;
  ticker: string; // ex: MXRF11
  data: string;
  tipo: string; // Renda Variável, Renda Fixa, FII, etc.
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
}

export class InvestimentosRepository {
  // Ref de subcoleção LEGADA (Raiz do BD)
  private get collectionRef() {
    return collection(db, 'investimentos');
  }

  listenInvestimentos(userIds: string[], callback: (data: Investimento[]) => void) {
    if (!userIds || userIds.length === 0) {
      callback([]);
      return () => {};
    }

    const q = query(
      this.collectionRef,
      where('userId', 'in', userIds),
      orderBy('data', 'desc')
    );

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Investimento);
      callback(data);
    });
  }

  async addInvestimento(userId: string, data: Partial<Investimento>) {
    const newDoc = doc(this.collectionRef);
    const batch = writeBatch(db);

    batch.set(newDoc, {
      ...data,
      userId: userId,
      valorUnitario: Number(data.valorUnitario || 0),
      quantidade: Number(data.quantidade || 0),
      valorTotal: Number(data.valorTotal || 0),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return newDoc.id;
  }

  async deleteInvestimento(id: string) {
    const { deleteDoc } = await import('firebase/firestore');
    const docRef = doc(db, 'investimentos', id);
    await deleteDoc(docRef);
  }
}
