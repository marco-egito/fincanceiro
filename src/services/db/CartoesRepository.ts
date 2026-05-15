import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { buildCartaoCreatePayload, buildCartaoUpdatePayload, normalizeCartaoRecord } from './cartoesRules';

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
      const data = snapshot.docs.map((doc) => normalizeCartaoRecord({ id: doc.id, ...doc.data() }));
      callback(data);
    });
  }

  async addCartao(data: Omit<Cartao, 'id' | 'userId'>) {
    await addDoc(this.collectionRef, buildCartaoCreatePayload(this.userId, data));
  }

  async updateCartao(id: string, data: Partial<Omit<Cartao, 'id' | 'userId'>>) {
    await updateDoc(doc(db, 'cartoes', id), buildCartaoUpdatePayload(data));
  }

  async deleteCartao(id: string) {
    await deleteDoc(doc(db, 'cartoes', id));
  }
}
