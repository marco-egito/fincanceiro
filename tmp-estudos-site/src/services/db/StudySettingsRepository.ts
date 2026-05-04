import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_REVIEW_INTERVALS, StudySettings } from '../../types/study';

const DEFAULT_SETTINGS: Omit<StudySettings, 'uid'> = {
  reviewIntervalsDays: [...DEFAULT_REVIEW_INTERVALS],
  defaultStudyGoalMinutes: 60,
  defaultReadingGoalPages: 20,
  weekStartsOn: 1,
};

export class StudySettingsRepository {
  constructor(private readonly userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar configurações.');
  }

  private get docRef() {
    return doc(db, 'study_settings', this.userId);
  }

  listenSettings(callback: (config: StudySettings) => void) {
    return onSnapshot(this.docRef, (docSnap) => {
      if (docSnap.exists()) {
        callback({ ...DEFAULT_SETTINGS, ...docSnap.data(), uid: this.userId } as StudySettings);
      } else {
        callback({ ...DEFAULT_SETTINGS, uid: this.userId });
      }
    });
  }

  async updateSettings(partialConfig: Partial<StudySettings>) {
    await setDoc(
      this.docRef,
      {
        ...partialConfig,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}
