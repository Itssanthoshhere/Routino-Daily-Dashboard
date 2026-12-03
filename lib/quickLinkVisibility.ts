import type {QuickLink} from '@/types/dashboard';
import {isReadingLink,readingStatus} from '@/lib/noteOrganization';
/** Hide reviewed reading items from shortcut tiles without removing shared records. */
export function overviewQuickLinks(links:QuickLink[],legacyRead:readonly string[]=[]){return links.filter(link=>!isReadingLink(link)||readingStatus(link,legacyRead.includes(link.id))!=='read');}
