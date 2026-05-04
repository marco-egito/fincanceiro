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
import { StudyPlan } from '../../types/study';
import { normalizeUserIds } from './helpers';

export class StudyPlansRepository {
  constructor(private readonly userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar cronogramas.');
  }

  private get collectionRef() {
    return collection(db, 'study_plans');
  }

  listenPlans(userIds: string[], callback: (data: StudyPlan[]) => void) {
    const normalizedIds = normalizeUserIds(userIds);
    if (!normalizedIds.length) {
      callback([]);
      return () => undefined;
    }

    const q = query(this.collectionRef, where('userId', 'in', normalizedIds));
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }) as StudyPlan)
        .sort((a, b) => b.dataInicio.localeCompare(a.dataInicio));
      callback(data);
    });
  }

  async addPlan(plan: Partial<StudyPlan>) {
    const ref = doc(this.collectionRef);
    await setDoc(ref, {
      ...plan,
      userId: this.userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }

  async updatePlan(id: string, plan: Partial<StudyPlan>) {
    await updateDoc(doc(db, 'study_plans', id), {
      ...plan,
      updatedAt: serverTimestamp(),
    });
  }

  async deletePlan(id: string) {
    await deleteDoc(doc(db, 'study_plans', id));
  }
}
