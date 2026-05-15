import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../services/firebase';
import {
  buildFinanceCsvDatasets,
  collectCounts,
  convertRowsToCsv,
  type ExportCollectionResult,
  type FinanceBackupData,
  formatBackupBaseName,
} from './exportFinanceBackupRules';

export interface FinanceBackupSummary {
  fileName: string;
  counts: Record<string, number>;
}

export interface FinanceCsvExportSummary {
  fileNames: string[];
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

const asRecord = (value: unknown): Record<string, unknown> => {
  if (typeof value === 'object' && value !== null) {
    return value as Record<string, unknown>;
  }

  return { value };
};

async function exportOwnedCollection(userId: string, collectionName: string): Promise<ExportCollectionResult> {
  const snapshot = await getDocs(query(collection(db, collectionName), where('userId', '==', userId)));

  return {
    count: snapshot.size,
    items: snapshot.docs.map((docSnapshot) => ({
      id: docSnapshot.id,
      ...asRecord(sanitizeSnapshotData(docSnapshot.data())),
    })),
  };
}

function triggerDownload(fileName: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function buildFinanceBackupData(userId: string): Promise<FinanceBackupData> {
  const userSnapshot = await getDoc(doc(db, 'users', userId));
  const configSnapshot = await getDoc(doc(db, 'user_configs', userId));

  const userData = userSnapshot.exists() ? asRecord(sanitizeSnapshotData(userSnapshot.data())) : null;
  const configData = configSnapshot.exists() ? asRecord(sanitizeSnapshotData(configSnapshot.data())) : null;

  const linkedMemberIds = Array.isArray(userData?.connectedMembers)
    ? (userData.connectedMembers as string[]).filter((memberId) => memberId !== userId)
    : [];

  const familyMembers = await Promise.all(
    linkedMemberIds.map(async (memberId) => {
      const memberSnapshot = await getDoc(doc(db, 'users', memberId));
      return memberSnapshot.exists()
        ? {
            id: memberSnapshot.id,
            ...asRecord(sanitizeSnapshotData(memberSnapshot.data())),
          }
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

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    ownerUserId: userId,
    profile: userData ? { id: userId, ...userData } : null,
    config: configData ? { id: userId, ...configData } : null,
    family: {
      connectedMembers: familyMembers,
    },
    collections,
  };
}

export async function exportFinanceBackup(userId: string): Promise<FinanceBackupSummary> {
  const data = await buildFinanceBackupData(userId);
  const baseName = formatBackupBaseName(data.generatedAt);
  const fileName = `${baseName}.json`;

  triggerDownload(fileName, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');

  return {
    fileName,
    counts: collectCounts(data),
  };
}

export async function exportFinanceBackupCsv(userId: string): Promise<FinanceCsvExportSummary> {
  const data = await buildFinanceBackupData(userId);
  const baseName = formatBackupBaseName(data.generatedAt);
  const datasets = buildFinanceCsvDatasets(data);

  const fileNames = datasets
    .filter((dataset) => dataset.rows.length > 0)
    .map((dataset, index) => {
      const fileName = `${baseName}-${dataset.name}.csv`;
      const csv = convertRowsToCsv(dataset.rows);
      window.setTimeout(() => {
        triggerDownload(fileName, csv, 'text/csv;charset=utf-8');
      }, index * 120);
      return fileName;
    });

  return {
    fileNames,
    counts: collectCounts(data),
  };
}
