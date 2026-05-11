import { getFirestore } from 'firebase-admin/firestore';
import * as admin from 'firebase-admin';

admin.initializeApp({ projectId: 'marco-apps-hub' });
const db = getFirestore('financeiro-db');

async function fixUsers() {
  const users = await db.collection('users').get();
  const validUids = users.docs.map(d => d.id);
  
  for (const doc of users.docs) {
    const data = doc.data();
    if (Array.isArray(data.connectedMembers)) {
      const filtered = data.connectedMembers.filter((uid: string) => validUids.includes(uid));
      if (filtered.length !== data.connectedMembers.length) {
        console.log(`Fixing user ${doc.id}: removing invalid UIDs`);
        await doc.ref.update({ connectedMembers: filtered });
      }
    }
  }
}
fixUsers().catch(console.error);
