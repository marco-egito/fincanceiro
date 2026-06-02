import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';

export interface Assinatura {
  id: string;
  ownerId: string;
  descricao: string;
  valorBase: number;
  tipoValor: 'fixo' | 'variavel';
  diaVencimento: number; // 1-31
  categoriaId: string;
  contaId?: string;
  cartaoId?: string;
  status: 'ativa' | 'pausada';
  notas?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export class AssinaturasRepository {
  private ownerId: string;

  constructor(ownerId: string) {
    if (!ownerId) throw new Error('O ID do dono é obrigatório para acessar Assinaturas.');
    this.ownerId = ownerId;
  }

  private get collectionRef() {
    return collection(db, 'assinaturas');
  }

  listenAssinaturas(userIds: string[], callback: (assinaturas: Assinatura[]) => void) {
    if (userIds.length === 0) {
      callback([]);
      return () => {};
    }

    const q = query(this.collectionRef, where('ownerId', 'in', userIds));

    return onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          ...data,
          id: doc.id,
          createdAt: data.createdAt?.toDate(),
          updatedAt: data.updatedAt?.toDate(),
        } as Assinatura;
      });
      // Ordenar por dia do vencimento para mostrar na ordem lógica
      docs.sort((a, b) => a.diaVencimento - b.diaVencimento);
      callback(docs);
    });
  }

  async addAssinatura(assinatura: Omit<Assinatura, 'id' | 'createdAt' | 'updatedAt' | 'ownerId'>) {
    const newDocRef = doc(this.collectionRef);
    const dataToSave = {
      ...assinatura,
      ownerId: this.ownerId, // Força a regra de dono
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(newDocRef, dataToSave);
    return newDocRef.id;
  }

  async updateAssinatura(id: string, updates: Partial<Omit<Assinatura, 'id' | 'ownerId' | 'createdAt'>>) {
    const docRef = doc(this.collectionRef, id);
    const dataToSave = {
      ...updates,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(docRef, dataToSave);
  }

  async deleteAssinatura(id: string) {
    const docRef = doc(this.collectionRef, id);
    await deleteDoc(docRef);
  }
}
