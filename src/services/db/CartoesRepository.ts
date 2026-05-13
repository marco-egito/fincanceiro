import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';

export interface Cartao {
  id?: string;
  userId: string;
  nome: string;
  banco: string;
  limite: number;
  finalBandeira?: string;
  vencimento: number;
  diaVencimento?: number;
  fechamento: number;
  diaFechamento?: number;
  cor?: string;
}

export class CartoesRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar os Cartões.');
    this.userId = userId;
  }

  // Ref de subcoleção LEGADA (Raiz do BD)
  private get collectionRef() {
    return collection(db, 'cartoes');
  }

  listenCartoes(callback: (data: Cartao[]) => void) {
    const q = query(
      this.collectionRef,
      where('userId', '==', this.userId)
    );

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          ...d,
          fechamento: d.fechamento || d.diaFechamento || 1,
          vencimento: d.vencimento || d.diaVencimento || 1,
        } as Cartao;
      });
      callback(data);
    });
  }

  async addCartao(data: Omit<Cartao, 'id' | 'userId'>) {
    await addDoc(this.collectionRef, {
      ...data,
      userId: this.userId,
      limite: Number(data.limite || 0),
      fechamento: Number(data.fechamento || data.diaFechamento || 1),
      vencimento: Number(data.vencimento || data.diaVencimento || 1),
      diaFechamento: Number(data.fechamento || data.diaFechamento || 1),
      diaVencimento: Number(data.vencimento || data.diaVencimento || 1),
    });
  }

  async updateCartao(id: string, data: Partial<Omit<Cartao, 'id' | 'userId'>>) {
    await updateDoc(doc(db, 'cartoes', id), {
      ...data,
      limite: Number(data.limite || 0),
      fechamento: Number(data.fechamento || data.diaFechamento || 1),
      vencimento: Number(data.vencimento || data.diaVencimento || 1),
      diaFechamento: Number(data.fechamento || data.diaFechamento || 1),
      diaVencimento: Number(data.vencimento || data.diaVencimento || 1),
    });
  }

  async deleteCartao(id: string) {
    await deleteDoc(doc(db, 'cartoes', id));
  }
}
