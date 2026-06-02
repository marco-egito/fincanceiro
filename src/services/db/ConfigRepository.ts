import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

export interface UserConfig {
  uid: string;
  metaGlobalGastos: number;
  saldoCaixaPCD: number;
  tema?: 'light' | 'dark';
  showSystemTutorial?: boolean;
  showDashboardTutorial?: boolean;
  showReceitasTutorial?: boolean;
  showDespesasTutorial?: boolean;
  showInvestimentosTutorial?: boolean;
  showCartoesTutorial?: boolean;
  showSettingsTutorial?: boolean;
  geminiApiKey?: string;
  aiInsightsCache?: string;
  aiInsightsLastUpdate?: string; // ISO date format
  aiInsightsFrequency?: 'always' | 'daily' | 'weekly' | 'never';
}

const DEFAULT_CONFIG: UserConfig = {
  uid: '',
  metaGlobalGastos: 15000,
  saldoCaixaPCD: 0,
  tema: 'light',
  showSystemTutorial: true,
  showDashboardTutorial: true,
  showReceitasTutorial: true,
  showDespesasTutorial: true,
  showInvestimentosTutorial: true,
  showCartoesTutorial: true,
  showSettingsTutorial: true,
  aiInsightsFrequency: 'daily',
};

export class ConfigRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar Configurações.');
    this.userId = userId;
  }

  private get docRef() {
    return doc(db, 'user_configs', this.userId);
  }

  // Escuta as configurações em tempo real
  listenConfig(callback: (config: UserConfig) => void) {
    return onSnapshot(this.docRef, (docSnap) => {
      if (docSnap.exists()) {
        callback({ ...DEFAULT_CONFIG, ...docSnap.data(), uid: this.userId } as UserConfig);
      } else {
        // Se não existir, retorna os defaults
        callback({ ...DEFAULT_CONFIG, uid: this.userId });
      }
    });
  }

  // Atualiza as configurações
  async updateConfig(partialConfig: Partial<UserConfig>) {
    await setDoc(this.docRef, partialConfig, { merge: true });
  }
}
