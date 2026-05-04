export const normalizeUserIds = (userIds: string[]) =>
  Array.from(new Set(userIds.filter(Boolean))).slice(0, 10);
