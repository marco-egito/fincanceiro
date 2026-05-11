import { Firestore, WriteBatch, writeBatch } from 'firebase/firestore';

const DEFAULT_CHUNK_SIZE = 450;

export async function commitInChunks<T>(
  firestore: Firestore,
  items: T[],
  applyOperation: (batch: WriteBatch, item: T) => void,
  chunkSize: number = DEFAULT_CHUNK_SIZE
): Promise<void> {
  if (chunkSize <= 0) {
    throw new Error('chunkSize deve ser maior que zero.');
  }

  for (let start = 0; start < items.length; start += chunkSize) {
    const batch = writeBatch(firestore);
    const chunk = items.slice(start, start + chunkSize);

    chunk.forEach((item) => applyOperation(batch, item));

    await batch.commit();
  }
}
