import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  serverTimestamp,
  startAfter,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { clampPageSize, PageRequest, PageResult } from './pagination';
import { buildReceitaPayload } from './receitasRules';

export interface Receita {
  id?: string;
  userId: string;
  descricao: string;
  valor: number;
  data: string;
  categoriaId: string;
  categoria?: string; 
  contaId?: string;
  conta?: string;
  nomeConta?: string;
  recebido: boolean;
  recorrente?: boolean;
  ultimaGeracao?: string;
  recorrenciaParentId?: string;
}

export class ReceitasRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar as Receitas.');
    this.userId = userId;
  }

  // Ref de subcoleção LEGADA (Raiz do BD)
  private get collectionRef() {
    return collection(db, 'receitas');
  }

  private buildQueryConstraints(start: string, end: string, userIds: string[]): QueryConstraint[] {
    const effectiveUserIds = userIds.length ? userIds : [this.userId];
    const qOps: QueryConstraint[] = [where('userId', 'in', effectiveUserIds)];

    if (start !== 'all' && end !== 'all') {
      qOps.push(where('data', '>=', start));
      qOps.push(where('data', '<=', end));
    }

    qOps.push(orderBy('data', 'desc'));
    return qOps;
  }

  listenReceitas(start: string, end: string, userIds: string[], callback: (data: Receita[]) => void) {
    const q = query(this.collectionRef, ...this.buildQueryConstraints(start, end, userIds));

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Receita);
      callback(data);
    });
  }

  async getReceitasPage({
    start,
    end,
    userIds,
    pageSize,
    cursor = null,
  }: PageRequest): Promise<PageResult<Receita>> {
    const safePageSize = clampPageSize(pageSize);
    const qOps = [...this.buildQueryConstraints(start, end, userIds)];

    if (cursor) {
      qOps.push(startAfter(cursor));
    }

    qOps.push(limit(safePageSize + 1));

    const snapshot = await getDocs(query(this.collectionRef, ...qOps));
    const hasNextPage = snapshot.docs.length > safePageSize;
    const visibleDocs = snapshot.docs.slice(0, safePageSize);

    return {
      items: visibleDocs.map((docSnapshot) => ({ id: docSnapshot.id, ...docSnapshot.data() }) as Receita),
      hasNextPage,
      nextCursor: hasNextPage ? visibleDocs[visibleDocs.length - 1] ?? null : null,
      pageSize: safePageSize,
    };
  }

  async addReceita(receita: Partial<Receita>) {
    const newDoc = doc(this.collectionRef);
    const batch = writeBatch(db);

    batch.set(newDoc, {
      ...buildReceitaPayload(this.userId, receita),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return newDoc.id;
  }

  async deleteReceita(id: string) {
     const docRef = doc(db, 'receitas', id);
     await deleteDoc(docRef);
  }
}
