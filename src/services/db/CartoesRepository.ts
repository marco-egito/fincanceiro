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
}
