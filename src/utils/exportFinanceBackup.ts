import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../services/firebase';

interface ExportCollectionResult<T = Record<string, unknown>> {
  count: number;
  items: T[];
}

export interface FinanceBackupSummary {
  fileName: string;
  counts: Record<string, number>;
}

const USER_OWNED_COLLECTIONS = [
  'receitas',
  'despesas',
  'investimentos',
  'eventos_investimento',
  'cartoes',
  'contas',
  'caixinhas',
] as const;

const sanitizeSnapshotData = (value: unknown): unknown => {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeSnapshotData);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === 'object') {
    if ('toDate' in (value as Record<string, unknown>) && typeof (value as { toDate?: () => Date }).toDate === 'function') {
      return (value as { toDate: () => Date }).toDate().toISOString();
    }

    return Object.entries(value as Record<string, unknown>).reduce<Record<string, unknown>>((acc, [key, nestedValue]) => {
      acc[key] = sanitizeSnapshotData(nestedValue);
      return acc;
    }, {});
  }

  return value;
};

async function exportOwnedCollection(userId: string, collectionName: string): Promise<ExportCollectionResult> {
  const snapshot = await getDocs(query(collection(db, collectionName), where('userId', '==', userId)));

  return {
    count: snapshot.size,
    items: snapshot.docs.map((docSnapshot) => ({
      id: docSnapshot.id,
      ...sanitizeSnapshotData(docSnapshot.data()),
    })),
  };
}

function triggerJsonDownload(fileName: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function exportFinanceBackup(userId: string): Promise<FinanceBackupSummary> {
  const userSnapshot = await getDoc(doc(db, 'users', userId));
  const configSnapshot = await getDoc(doc(db, 'user_configs', userId));

  const userData = userSnapshot.exists() ? sanitizeSnapshotData(userSnapshot.data()) : null;
  const configData = configSnapshot.exists() ? sanitizeSnapshotData(configSnapshot.data()) : null;

  const linkedMemberIds = Array.isArray((userData as { connectedMembers?: unknown[] } | null)?.connectedMembers)
    ? ((userData as { connectedMembers?: string[] }).connectedMembers || []).filter((memberId) => memberId !== userId)
    : [];

  const familyMembers = await Promise.all(
    linkedMemberIds.map(async (memberId) => {
      const memberSnapshot = await getDoc(doc(db, 'users', memberId));
      return memberSnapshot.exists()
        ? { id: memberSnapshot.id, ...sanitizeSnapshotData(memberSnapshot.data()) }
        : { id: memberId, missing: true };
    })
  );

  const ownedCollectionEntries = await Promise.all(
    USER_OWNED_COLLECTIONS.map(async (collectionName) => [
      collectionName,
      await exportOwnedCollection(userId, collectionName),
    ] as const)
  );

  const collections = ownedCollectionEntries.reduce<Record<string, ExportCollectionResult>>((acc, [collectionName, result]) => {
    acc[collectionName] = result;
    return acc;
  }, {});

  const generatedAt = new Date();
  const fileName = `financeiro-backup-${generatedAt.toISOString().slice(0, 10)}.json`;

  const payload = {
    version: 1,
    generatedAt: generatedAt.toISOString(),
    ownerUserId: userId,
    profile: userData ? { id: userId, ...userData } : null,
    config: configData ? { id: userId, ...configData } : null,
    family: {
      connectedMembers: familyMembers,
    },
    collections,
  };

  triggerJsonDownload(fileName, payload);

  return {
    fileName,
    counts: {
      users: userData ? 1 : 0,
      user_configs: configData ? 1 : 0,
      family_members: familyMembers.length,
      ...Object.fromEntries(Object.entries(collections).map(([collectionName, result]) => [collectionName, result.count])),
    },
  };
}
