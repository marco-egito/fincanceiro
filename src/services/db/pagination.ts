import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';

export const DEFAULT_PAGE_SIZE = 100;
export const MAX_PAGE_SIZE = 1000;

export type PaginationCursor = QueryDocumentSnapshot<DocumentData> | null;

export interface PageRequest {
  start: string;
  end: string;
  userIds: string[];
  pageSize?: number;
  cursor?: PaginationCursor;
}

export interface PageResult<T> {
  items: T[];
  hasNextPage: boolean;
  nextCursor: PaginationCursor;
  pageSize: number;
}

export const clampPageSize = (pageSize?: number) => {
  if (!pageSize) {
    return DEFAULT_PAGE_SIZE;
  }

  return Math.min(Math.max(pageSize, 1), MAX_PAGE_SIZE);
};
