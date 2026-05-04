import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

export interface ContaBancaria {
  id?: string;
  userId: string;
  nome: string;
  banco: string;
  agencia?: string;
  numeroConta?: string;
  saldoInicial?: number;
  cor?: string;
}

export class ContasRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar as Contas.');
    this.userId = userId;
  }

  private get collectionRef() {
    return collection(db, 'contas');
  }

  listenContas(callback: (data: ContaBancaria[]) => void) {
    const q = query(
      this.collectionRef,
      where('userId', '==', this.userId)
    );

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as ContaBancaria);
      callback(data);
    });
  }
}
