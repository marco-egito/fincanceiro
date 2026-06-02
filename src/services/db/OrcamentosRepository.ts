import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

export interface Orcamento {
  id?: string;
  categoriaId: string;
  valor: number;
  escopo: 'familiar' | 'individual' | 'usuarios_especificos';
  ownerId: string;
  usuariosPermitidos?: string[]; // IDs of users when scope is 'usuarios_especificos'
}

export class OrcamentosRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar os Orçamentos.');
    this.userId = userId;
  }

  private get collectionRef() {
    return collection(db, 'orcamentos');
  }

  listenOrcamentos(userIds: string[], callback: (data: Orcamento[]) => void) {
    const effectiveUserIds = userIds.length ? userIds : [this.userId];
    const q = query(this.collectionRef, where('ownerId', 'in', effectiveUserIds));

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Orcamento);
      callback(data);
    });
  }

  async salvarOrcamento(orcamento: Orcamento) {
    const { id, ...data } = orcamento;
    const ref = id ? doc(this.collectionRef, id) : doc(this.collectionRef);
    
    await setDoc(ref, {
      ...data,
      ownerId: this.userId // Force ownership to the current user
    }, { merge: true });
  }

  async deleteOrcamento(id: string) {
    const ref = doc(this.collectionRef, id);
    await deleteDoc(ref);
  }
}
