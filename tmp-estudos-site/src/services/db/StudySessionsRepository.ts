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
import { StudySession } from '../../types/study';
import { normalizeUserIds } from './helpers';

export class StudySessionsRepository {
  constructor(private readonly userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar sessões.');
  }

  private get collectionRef() {
    return collection(db, 'study_sessions');
  }

  listenSessions(userIds: string[], callback: (data: StudySession[]) => void) {
    const normalizedIds = normalizeUserIds(userIds);
    if (!normalizedIds.length) {
      callback([]);
      return () => undefined;
    }

    const q = query(this.collectionRef, where('userId', 'in', normalizedIds));
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }) as StudySession)
        .sort((a, b) => {
          const aKey = `${a.dataSessao} ${a.horaInicio || ''}`;
          const bKey = `${b.dataSessao} ${b.horaInicio || ''}`;
          return bKey.localeCompare(aKey);
        });
      callback(data);
    });
  }

  async addSession(session: Partial<StudySession>) {
    const ref = doc(this.collectionRef);
    await setDoc(ref, {
      ...session,
      userId: this.userId,
      duracaoMinutos: Number(session.duracaoMinutos || 0),
      exerciciosResolvidos: Number(session.exerciciosResolvidos || 0),
      acertos: Number(session.acertos || 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }

  async updateSession(id: string, session: Partial<StudySession>) {
    await updateDoc(doc(db, 'study_sessions', id), {
      ...session,
      duracaoMinutos: Number(session.duracaoMinutos || 0),
      exerciciosResolvidos: Number(session.exerciciosResolvidos || 0),
      acertos: Number(session.acertos || 0),
      updatedAt: serverTimestamp(),
    });
  }

  async deleteSession(id: string) {
    await deleteDoc(doc(db, 'study_sessions', id));
  }
}
