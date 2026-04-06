/**
 * init-firebase.ts
 * Inicialização central do Firebase v10 (Modular)
 */

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Credenciais do seu projeto
const firebaseConfig = {
  apiKey: 'AIzaSyBUVO7WGFuRxrjdhIqw5wK2tX_dz5CFCfY',
  authDomain: 'controle-financeiro-mj.firebaseapp.com',
  projectId: 'controle-financeiro-mj',
  storageBucket: 'controle-financeiro-mj.firebasestorage.app',
  messagingSenderId: '602698353319',
  appId: '1:602698353319:web:6df33358030de3aae06982',
};

// Inicializa a aplicação
const app = initializeApp(firebaseConfig);

// Exporta as instâncias para serem usadas por outros módulos
export const auth = getAuth(app);
export const db = getFirestore(app);

// Camada de compatibilidade para ferramentas externas ou debug no console
(window as any).firebaseApp = { auth, db };

console.log('✅ Firebase inicializado via módulos npm.');
