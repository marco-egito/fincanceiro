import {
  DEFAULT_REVIEW_INTERVALS,
  ReadingItem,
  ReadingMetrics,
  StudySession,
  StudyTotals,
} from './types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const calculateAccuracyRate = (exercisesResolved: number, correctAnswers: number) => {
  if (exercisesResolved <= 0) {
    return 0;
  }

  return clamp(correctAnswers / exercisesResolved, 0, 1);
};

export const calculateStudyDays = (startDate: string, endDate: string) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diff = Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY);

  return Math.max(diff, 0);
};

export const buildReviewDates = (
  sessionDate: string,
  intervals: readonly number[] = DEFAULT_REVIEW_INTERVALS
) => {
  const baseDate = new Date(sessionDate);

  return intervals.map((interval) => {
    const next = new Date(baseDate);
    next.setDate(next.getDate() + interval);
    return next.toISOString().slice(0, 10);
  });
};

export const calculateReadingMetrics = (item: ReadingItem, referenceDate = new Date()): ReadingMetrics => {
  const totalPages = Math.max(item.endPage - item.startPage + 1, 0);
  const remainingPages = clamp(item.endPage - item.currentPage + 1, 0, totalPages);
  const progressPercent = totalPages === 0 ? 0 : clamp(1 - remainingPages / totalPages, 0, 1);

  let pagesPerDayNeeded = 0;
  if (item.dueDate) {
    const dueDate = new Date(item.dueDate);
    const diffDays = Math.ceil((dueDate.getTime() - referenceDate.getTime()) / MS_PER_DAY);
    pagesPerDayNeeded = diffDays > 0 ? Math.ceil(remainingPages / diffDays) : remainingPages;
  }

  return {
    totalPages,
    remainingPages,
    progressPercent,
    pagesPerDayNeeded,
  };
};

export const summarizeSessions = (
  sessions: StudySession[],
  today = new Date(),
  weekStartsOn: 0 | 1 = 1
): StudyTotals => {
  const todayKey = today.toISOString().slice(0, 10);
  const startOfWeek = new Date(today);
  const currentWeekday = startOfWeek.getDay();
  const offset = weekStartsOn === 1 ? (currentWeekday === 0 ? 6 : currentWeekday - 1) : currentWeekday;
  startOfWeek.setDate(startOfWeek.getDate() - offset);
  startOfWeek.setHours(0, 0, 0, 0);

  let dailyMinutes = 0;
  let weeklyMinutes = 0;
  let totalMinutes = 0;
  let exercisesResolved = 0;
  let correctAnswers = 0;

  for (const session of sessions) {
    totalMinutes += session.durationMinutes;
    exercisesResolved += session.exercisesResolved;
    correctAnswers += session.correctAnswers;

    if (session.sessionDate === todayKey) {
      dailyMinutes += session.durationMinutes;
    }

    const sessionDate = new Date(session.sessionDate);
    if (sessionDate >= startOfWeek && sessionDate <= today) {
      weeklyMinutes += session.durationMinutes;
    }
  }

  return {
    dailyMinutes,
    weeklyMinutes,
    totalMinutes,
    exercisesResolved,
    correctAnswers,
    accuracyRate: calculateAccuracyRate(exercisesResolved, correctAnswers),
  };
};
