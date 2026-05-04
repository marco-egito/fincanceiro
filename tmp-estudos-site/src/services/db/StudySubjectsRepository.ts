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
import { StudySubject } from '../../types/study';
import { normalizeUserIds } from './helpers';

export class StudySubjectsRepository {
  constructor(private readonly userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar matérias.');
  }

  private get collectionRef() {
    return collection(db, 'study_subjects');
  }

  listenSubjects(userIds: string[], callback: (data: StudySubject[]) => void) {
    const normalizedIds = normalizeUserIds(userIds);
    if (!normalizedIds.length) {
      callback([]);
      return () => undefined;
    }

    const q = query(this.collectionRef, where('userId', 'in', normalizedIds));
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }) as StudySubject)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      callback(data);
    });
  }

  async addSubject(subject: Partial<StudySubject>) {
    const ref = doc(this.collectionRef);
    await setDoc(ref, {
      ...subject,
      userId: this.userId,
      ativo: subject.ativo ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }

  async updateSubject(id: string, subject: Partial<StudySubject>) {
    await updateDoc(doc(db, 'study_subjects', id), {
      ...subject,
      updatedAt: serverTimestamp(),
    });
  }

  async deleteSubject(id: string) {
    await deleteDoc(doc(db, 'study_subjects', id));
  }
}
