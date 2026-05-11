import { getFirestore } from 'firebase-admin/firestore';
import * as admin from 'firebase-admin';

admin.initializeApp({ projectId: 'marco-apps-hub' });
const db = getFirestore('financeiro-db');

async function check() {
    const despesas = await db.collection('despesas').limit(1).get();
    if (!despesas.empty) {
        console.log("Old Despesa userId:", despesas.docs[0].data().userId);
    }
    const users = await db.collection('users').get();
    users.forEach(u => {
        console.log("Old User:", u.id, u.data().email);
    });
}
check().catch(console.error);
