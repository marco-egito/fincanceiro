import { collection, doc, query, where, orderBy, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

export interface EventoInvestimento {
  id?: string;
  userId?: string; 
  ticker: string; // ex: MXRF11
  data: string;
  tipo: string; // venda, dividendos, jcp, rendimento
  quantidade?: number; // Para vendas
  valor: number; // Valor Total recebido
  impostoRetido?: number; 
}

export class EventosInvestimentoRepository {
  private get collectionRef() {
    return collection(db, 'eventos_investimento');
  }

  listenEventos(userIds: string[], callback: (data: EventoInvestimento[]) => void) {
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
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as EventoInvestimento);
      callback(data);
    });
  }

  async addEvento(userId: string, data: Partial<EventoInvestimento>) {
    const newDoc = doc(this.collectionRef);
    const batch = writeBatch(db);

    batch.set(newDoc, {
      ...data,
      userId: userId,
      valor: Number(data.valor || 0),
      quantidade: Number(data.quantidade || 0),
      impostoRetido: Number(data.impostoRetido || 0),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return newDoc.id;
  }

  async deleteEvento(id: string) {
    const { deleteDoc } = await import('firebase/firestore');
    const docRef = doc(db, 'eventos_investimento', id);
    await deleteDoc(docRef);
  }
}
