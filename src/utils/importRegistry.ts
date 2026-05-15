import { collection, documentId, getDocs, query, where, type Firestore } from 'firebase/firestore';

export async function findExistingImportRegistryIds(
  database: Firestore,
  registryIds: string[]
): Promise<Set<string>> {
  const existingIds = new Set<string>();
  const chunkSize = 30;

  for (let index = 0; index < registryIds.length; index += chunkSize) {
    const chunk = registryIds.slice(index, index + chunkSize);
    const snapshot = await getDocs(
      query(collection(database, 'import_registry'), where(documentId(), 'in', chunk))
    );

    snapshot.forEach((docSnapshot) => {
      existingIds.add(docSnapshot.id);
    });
  }

  return existingIds;
}
