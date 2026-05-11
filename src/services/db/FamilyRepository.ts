import { doc, getDoc, getDocs, collection, query, where } from 'firebase/firestore';
import { db } from '../firebase';

export interface FamilyMember {
  uid: string;
  name: string;
  email?: string;
  role: string;
  status: 'me' | 'ativo' | 'pendente';
  photoURL?: string | null;
}

interface FamilyUserSnapshot {
  name?: string;
  email?: string;
  photoURL?: string | null;
  connectedMembers?: string[];
  familyRoles?: Record<string, string>;
  pendingInvites?: PendingInvite[];
}

interface PendingInvite {
  email: string;
  role: string;
}

export class FamilyRepository {
  private currentUid: string;

  constructor(currentUid: string) {
    this.currentUid = currentUid;
  }

  // Idêntico à lógica de getConnectedMembersDetails() do firestore.ts do sistema original
  async getConnectedMembersDetails(): Promise<FamilyMember[]> {
    if (!this.currentUid) return [];

    const userDoc = await getDoc(doc(db, 'users', this.currentUid));
    if (!userDoc.exists()) {
        return [{ uid: this.currentUid, name: 'Eu', role: 'Você', status: 'me' }];
    }
    
    const data = userDoc.data() as FamilyUserSnapshot;

    const ids = data?.connectedMembers || [];
    const roles = data?.familyRoles || {};
    const pending = data?.pendingInvites || [];

    const eu: FamilyMember = {
      uid: this.currentUid,
      name: data?.name || 'Eu',
      email: data?.email,
      role: 'Você',
      status: 'me',
      photoURL: data?.photoURL,
    };

    let membrosReais: FamilyMember[] = [];

    if (ids.length > 0) {
      const q = query(collection(db, 'users'), where('uid', 'in', ids));
      const snap = await getDocs(q);
      membrosReais = snap.docs
        .filter((d) => d.id !== this.currentUid)
        .map((d) => {
          const dData = d.data() as FamilyUserSnapshot;
          return {
            uid: d.id,
            name: dData.name || 'Familiar',
            email: dData.email,
            role: roles[d.id] || 'Familiar',
            status: 'ativo',
            photoURL: dData.photoURL,
          };
        });
    }

    const membrosPendentes: FamilyMember[] = pending.map((pendingInvite) => ({
      uid: pendingInvite.email, // using email as ID since they are not registered yet
      name: 'Convidado (Pendente)',
      email: pendingInvite.email,
      role: pendingInvite.role,
      status: 'pendente',
      photoURL: null,
    }));

    return [eu, ...membrosReais, ...membrosPendentes];
  }
}
