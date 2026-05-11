import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
admin.initializeApp({ projectId: 'marco-apps-hub' });
try {
  const db = getFirestore('financeiro-db');
  console.log('Success, db path:', db.collection('test').path);
} catch (e) {
  console.error(e);
}
