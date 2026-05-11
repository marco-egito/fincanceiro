import { getFirestore } from 'firebase-admin/firestore';
import * as admin from 'firebase-admin';

admin.initializeApp({ projectId: 'marco-apps-hub' });
const db = getFirestore('financeiro-db');

async function check() {
  const users = await db.collection('users').get();
  users.forEach(u => {
    console.log(u.id, "=>", u.data().connectedMembers);
  });
}
check().catch(console.error);
