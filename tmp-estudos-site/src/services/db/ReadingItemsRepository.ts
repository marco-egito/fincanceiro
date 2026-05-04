import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { ReadingItem } from '../../types/study';
import { normalizeUserIds } from './helpers';

export class ReadingItemsRepository {
  constructor(private readonly userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar leituras.');
  }

  private get collectionRef() {
    return collection(db, 'study_reading_items');
  }

  listenReadingItems(userIds: string[], callback: (data: ReadingItem[]) => void) {
    const normalizedIds = normalizeUserIds(userIds);
    if (!normalizedIds.length) {
      callback([]);
      return () => undefined;
    }

    const q = query(this.collectionRef, where('userId', 'in', normalizedIds));
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }) as ReadingItem)
        .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
      callback(data);
    });
  }

  async addReadingItem(item: Partial<ReadingItem>) {
    const ref = doc(this.collectionRef);
    await setDoc(ref, {
      ...item,
      userId: this.userId,
      paginaInicial: Number(item.paginaInicial || 0),
      paginaFinal: Number(item.paginaFinal || 0),
      paginaAtual: Number(item.paginaAtual || 0),
      metaDiariaPaginas: Number(item.metaDiariaPaginas || 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }

  async updateReadingItem(id: string, item: Partial<ReadingItem>) {
    await updateDoc(doc(db, 'study_reading_items', id), {
      ...item,
      paginaInicial: Number(item.paginaInicial || 0),
      paginaFinal: Number(item.paginaFinal || 0),
      paginaAtual: Number(item.paginaAtual || 0),
      metaDiariaPaginas: Number(item.metaDiariaPaginas || 0),
      updatedAt: serverTimestamp(),
    });
  }

  async deleteReadingItem(id: string) {
    await deleteDoc(doc(db, 'study_reading_items', id));
  }
}
