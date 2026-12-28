import {
  Target,
  CalendarDays,
  PieChart,
  Gauge,
  Inbox,
  ListTodo,
  StickyNote,
  Link2,
  Trash2,
  Wallet,
} from "lucide-react";
/** One navigation list for the desktop sidebar and mobile drawer. */
export const dashboardNavigation = [
  { icon: Target, label: "Overview" },
  { icon: CalendarDays, label: "Calendar" },
  { icon: PieChart, label: "Time Audit" },
  { icon: Gauge, label: "Trackers" },
  { icon: Wallet, label: "Finance" },
  { icon: Inbox, label: "Inbox" },
  { icon: ListTodo, label: "Tasks" },
  { icon: StickyNote, label: "Notes" },
  { icon: Link2, label: "Saved for Later" },
  { icon: Trash2, label: "Recycle Bin" },
];
