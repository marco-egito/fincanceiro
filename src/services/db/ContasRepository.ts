import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { buildContaCreatePayload, buildContaUpdatePayload, normalizeContaRecord } from './contasRules';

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
      const data = snapshot.docs.map((doc) => normalizeContaRecord({ id: doc.id, ...doc.data() }));
      callback(data);
    });
  }

  async addConta(data: Omit<ContaBancaria, 'id' | 'userId'>) {
    await addDoc(this.collectionRef, buildContaCreatePayload(this.userId, data));
  }

  async updateConta(id: string, data: Partial<Omit<ContaBancaria, 'id' | 'userId'>>) {
    await updateDoc(doc(db, 'contas', id), buildContaUpdatePayload(data));
  }

  async deleteConta(id: string) {
    await deleteDoc(doc(db, 'contas', id));
  }
}
