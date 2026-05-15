export interface ExportCollectionResult<T = Record<string, unknown>> {
  count: number;
  items: T[];
}

export interface FinanceBackupData {
  version: number;
  generatedAt: string;
  ownerUserId: string;
  profile: Record<string, unknown> | null;
  config: Record<string, unknown> | null;
  family: {
    connectedMembers: Record<string, unknown>[];
  };
  collections: Record<string, ExportCollectionResult>;
}

export interface FinanceCsvDataset {
  name: string;
  rows: Record<string, unknown>[];
}

export function formatBackupBaseName(generatedAt: string) {
  return `financeiro-backup-${generatedAt.slice(0, 10)}`;
}

export function collectCounts(data: FinanceBackupData) {
  return {
    users: data.profile ? 1 : 0,
    user_configs: data.config ? 1 : 0,
    family_members: data.family.connectedMembers.length,
    ...Object.fromEntries(Object.entries(data.collections).map(([collectionName, result]) => [collectionName, result.count])),
  };
}

export function flattenRecord(record: Record<string, unknown>, prefix = ''): Record<string, string | number | boolean | null> {
  return Object.entries(record).reduce<Record<string, string | number | boolean | null>>((acc, [key, value]) => {
    const nextKey = prefix ? `${prefix}.${key}` : key;

    if (value === null || value === undefined) {
      acc[nextKey] = null;
      return acc;
    }

    if (Array.isArray(value)) {
      acc[nextKey] = JSON.stringify(value);
      return acc;
    }

    if (typeof value === 'object') {
      const nestedEntries = Object.entries(value as Record<string, unknown>);
      if (nestedEntries.length === 0) {
        acc[nextKey] = '{}';
        return acc;
      }

      Object.assign(acc, flattenRecord(value as Record<string, unknown>, nextKey));
      return acc;
    }

    acc[nextKey] = value as string | number | boolean;
    return acc;
  }, {});
}

function escapeCsvCell(value: unknown) {
  const normalized =
    value === null || value === undefined
      ? ''
      : typeof value === 'string'
        ? value
        : typeof value === 'number' || typeof value === 'boolean'
          ? String(value)
          : JSON.stringify(value);

  const escaped = normalized.replace(/"/g, '""');
  return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
}

export function convertRowsToCsv(rows: Record<string, unknown>[]) {
  const headers = Array.from(
    rows.reduce<Set<string>>((acc, row) => {
      Object.keys(row).forEach((key) => acc.add(key));
      return acc;
    }, new Set<string>())
  );

  const csvRows = [
    headers.join(','),
    ...rows.map((row) => headers.map((header) => escapeCsvCell(row[header])).join(',')),
  ];

  return csvRows.join('\n');
}

export function buildFinanceCsvDatasets(data: FinanceBackupData): FinanceCsvDataset[] {
  return [
    {
      name: 'users',
      rows: data.profile ? [flattenRecord(data.profile)] : [],
    },
    {
      name: 'user_configs',
      rows: data.config ? [flattenRecord(data.config)] : [],
    },
    {
      name: 'family_members',
      rows: data.family.connectedMembers.map((member) => flattenRecord(member)),
    },
    ...Object.entries(data.collections).map(([collectionName, result]) => ({
      name: collectionName,
      rows: result.items.map((item) => flattenRecord(item)),
    })),
    {
      name: 'manifest',
      rows: [
        flattenRecord({
          generatedAt: data.generatedAt,
          ownerUserId: data.ownerUserId,
          ...collectCounts(data),
        }),
      ],
    },
  ];
}
