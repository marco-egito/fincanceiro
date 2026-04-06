/**
 * auth.ts
 * Lógica de Autenticação e Gestão de Sessão (Modular v10)
 */

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './init-firebase';
import firestoreAPI from './firestore'; // Importante para verificar convites
import { UserProfile } from '../types';

const authAPI = {
  /**
   * Autentica o utilizador com e-mail e palavra-passe
   */
  async login(email: string, pass: string): Promise<User> {
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        pass
      );

      // VERIFICA CONVITES PENDENTES AO LOGAR
      if (userCredential.user.email) {
        try {
          await firestoreAPI.checkAndAcceptInvites(
            userCredential.user.email,
            userCredential.user.uid
          );
        } catch (e) {
          console.error('Erro ao processar convites no login:', e);
        }
      }

      return userCredential.user;
    } catch (error: any) {
      console.error('Erro no Login:', error.code);
      throw this.mapAuthError(error.code);
    }
  },

  /**
   * Cria uma nova conta e inicializa os dados no Firestore
   */
  async register(
    email: string,
    pass: string,
    profileData: Partial<UserProfile>
  ): Promise<User> {
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        pass
      );
      const user = userCredential.user;

      // Atualiza o nome de exibição no Firebase Auth
      await updateProfile(user, { displayName: profileData.name });

      // Cria o documento base do utilizador no Firestore
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        email: email,
        name: profileData.name,
        profession: profileData.profession || '',
        phone: profileData.phone || '',
        city: profileData.city || '',
        state: profileData.state || '',
        connectedMembers: [user.uid], // Adiciona a si mesmo como primeiro membro
        familyRoles: { [user.uid]: 'Titular' },
        createdAt: serverTimestamp(),
      });

      // VERIFICA CONVITES PENDENTES APÓS REGISTRO
      if (email) {
        try {
          await firestoreAPI.checkAndAcceptInvites(email, user.uid);
        } catch (e) {
          console.error('Erro ao processar convites no registro:', e);
        }
      }

      return user;
    } catch (error: any) {
      console.error('Erro no Registro:', error.code);
      throw this.mapAuthError(error.code);
    }
  },

  /**
   * Termina a sessão do utilizador
   */
  async logout(): Promise<void> {
    return await signOut(auth);
  },

  /**
   * Observa mudanças no estado da autenticação (Login/Logout)
   */
  observeAuthState(callback: (user: User | null) => void) {
    return onAuthStateChanged(auth, callback);
  },

  /**
   * Traduz erros técnicos do Firebase para mensagens compreensíveis
   */
  mapAuthError(code: string): string {
    switch (code) {
      case 'auth/invalid-email':
        return 'O endereço de e-mail não é válido.';
      case 'auth/user-disabled':
        return 'Este utilizador foi desativado.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'E-mail ou senha incorretos. Verifique os dados.';
      case 'auth/email-already-in-use':
        return 'Este e-mail é utilizado por outra conta.';
      case 'auth/weak-password':
        return 'A senha é demasiado fraca. Use pelo menos 6 caracteres.';
      case 'auth/network-request-failed':
        return 'Falha na ligação à rede. Verifique a sua internet.';
      default:
        return 'Ocorreu um erro inesperado. Tente novamente mais tarde.';
    }
  },
};

// Expõe para o objeto window para compatibilidade com o app.ts
(window as any).authAPI = authAPI;

export default authAPI;
