import { collection, doc, query, where, orderBy, onSnapshot, serverTimestamp, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { FirestoreTimestamp } from '../../types';

export interface Caixinha {
  id?: string;
  userId: string;
  titulo: string;
  valorMeta: number;
  valorAtual: number;
  dataInicio: string;
  prazo: string;
  cor?: string;
  icone?: string;
  createdAt?: FirestoreTimestamp;
}

export class CaixinhasRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar Caixinhas.');
    this.userId = userId;
  }

  private get collectionRef() {
    return collection(db, 'caixinhas');
  }

  listenCaixinhas(callback: (data: Caixinha[]) => void) {
    const q = query(
      this.collectionRef,
      where('userId', '==', this.userId),
      orderBy('createdAt', 'desc')
    );

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Caixinha);
      callback(data);
    });
  }

  async addCaixinha(data: Omit<Caixinha, 'id' | 'userId' | 'createdAt'>) {
    const newDocRef = doc(this.collectionRef);
    const caixinha: Caixinha = {
      ...data,
      id: newDocRef.id,
      userId: this.userId,
      createdAt: serverTimestamp()
    };
    await setDoc(newDocRef, caixinha);
    return newDocRef.id;
  }

  async updateCaixinha(id: string, data: Partial<Caixinha>) {
    const docRef = doc(db, 'caixinhas', id);
    await setDoc(docRef, data, { merge: true });
  }

  async deleteCaixinha(id: string) {
    const docRef = doc(db, 'caixinhas', id);
    await deleteDoc(docRef);
  }
}
