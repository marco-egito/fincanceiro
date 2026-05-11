import { getFirestore } from 'firebase-admin/firestore';
import * as admin from 'firebase-admin';

admin.initializeApp({ projectId: 'marco-apps-hub' });
const db = getFirestore('financeiro-db');

const uidMap: Record<string, string> = {
  'z4FVL7L33lgBswbLukzc5x9CUvg1': 'SWfG9X6fLQPtLjqNlaz2sh9bHGf2', // mrc.tls@gmail.com
  '1nQUjMcjaHPCjfw9hCDBrbQTAh12': 'wd3WOSiRWjQgO6K0fZyCV73qXqG2'  // jbvaz23@gmail.com
};

const collectionsWithUserId = [
  'despesas', 'receitas', 'cartoes', 'contas', 'investimentos', 
  'eventos_investimento', 'caixinhas', 'user_configs', 'import_registry'
];

async function migrate() {
  console.log("Starting UID migration...");

  // 1. Migrate standard collections containing `userId`
  for (const col of collectionsWithUserId) {
    for (const [oldUid, newUid] of Object.entries(uidMap)) {
      const snap = await db.collection(col).where('userId', '==', oldUid).get();
      let count = 0;
      const batch = db.batch();
      snap.forEach(doc => {
        batch.update(doc.ref, { userId: newUid });
        count++;
      });
      if (count > 0) {
        await batch.commit();
        console.log(`Updated ${count} documents in '${col}' for user ${oldUid} -> ${newUid}`);
      }
    }
  }

  // 2. Migrate invites (fromUid)
  for (const [oldUid, newUid] of Object.entries(uidMap)) {
    const snap = await db.collection('invites').where('fromUid', '==', oldUid).get();
    let count = 0;
    const batch = db.batch();
    snap.forEach(doc => {
      batch.update(doc.ref, { fromUid: newUid });
      count++;
    });
    if (count > 0) {
      await batch.commit();
      console.log(`Updated ${count} documents in 'invites' for fromUid ${oldUid} -> ${newUid}`);
    }
  }

  // 3. Migrate users collection (doc ID is UID)
  for (const [oldUid, newUid] of Object.entries(uidMap)) {
    const userDoc = await db.collection('users').doc(oldUid).get();
    if (userDoc.exists) {
      const data = userDoc.data();
      // update connectedMembers if it exists
      if (data && Array.isArray(data.connectedMembers)) {
        data.connectedMembers = data.connectedMembers.map((id: string) => uidMap[id] || id);
      }
      await db.collection('users').doc(newUid).set(data!);
      await db.collection('users').doc(oldUid).delete();
      console.log(`Migrated user profile document from ${oldUid} to ${newUid}`);
    }
  }

  console.log("Migration finished successfully!");
}

migrate().catch(console.error);
