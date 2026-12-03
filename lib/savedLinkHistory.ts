import type { QuickLink } from '@/types/dashboard';
import { readingStatus } from '@/lib/noteOrganization';
export type SavedLinkReviewEvent = { at: number; status: 'unread' | 'reading' | 'read' };
export function validSavedLinkHistory(value: unknown): value is SavedLinkReviewEvent[] {
  return Array.isArray(value) && value.length <= 200 && value.every(row => row && typeof row.at === 'number' && Number.isFinite(row.at) && row.at >= 0 && ['unread','reading','read'].includes(row.status));
}
export function withSavedLinkStatus(link: QuickLink, status: SavedLinkReviewEvent['status'], now = Date.now(), legacyRead = false): QuickLink {
  if (readingStatus(link, legacyRead) === status) return link;
  return { ...link, readLater: true, readingStatus: status, read: status === 'read', readingHistory: [...(link.readingHistory || []), { at: now, status }].slice(-200) };
}
