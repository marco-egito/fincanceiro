import { getFirestore } from 'firebase-admin/firestore';
import * as admin from 'firebase-admin';

admin.initializeApp({ projectId: 'marco-apps-hub' });
const db = getFirestore('financeiro-db');

async function check() {
  const missingUids = ['C0MvGNHurtMKlIFE5VxGOXM7WUZ2', '8XTTVfeLnxbxlNHMGN4O94llKDI2'];
  for (const uid of missingUids) {
    const snap = await db.collection('despesas').where('userId', '==', uid).get();
    console.log(`Despesas for ${uid}: ${snap.size}`);
  }
}
check().catch(console.error);
