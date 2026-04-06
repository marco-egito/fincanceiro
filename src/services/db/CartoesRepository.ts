import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

export interface Cartao {
  id?: string;
  userId: string;
  nome: string;
  banco: string;
  limite: number;
  finalBandeira?: string;
  vencimento: number;
  fechamento: number;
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
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Cartao);
      callback(data);
    });
  }
}
