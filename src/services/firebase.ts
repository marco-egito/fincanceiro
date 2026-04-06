import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBUVO7WGFuRxrjdhIqw5wK2tX_dz5CFCfY',
  authDomain: 'controle-financeiro-mj.firebaseapp.com',
  projectId: 'controle-financeiro-mj',
  storageBucket: 'controle-financeiro-mj.firebasestorage.app',
  messagingSenderId: '602698353319',
  appId: '1:602698353319:web:6df33358030de3aae06982',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
