export type Priority = 'low' | 'medium' | 'high';
export type DayType = 'weekday' | 'weekend';
export type EntryKind = 'work' | 'break';

export interface Entry {
  id: string;
  date: string;
  title: string;
  startMin: number;
  durationMin: number;
  kind: EntryKind;
  priority: Priority;
  completed: boolean;
}

export interface EntryInput {
  date: string;
  title: string;
  startMin: number;
  durationMin: number;
  kind: EntryKind;
  priority: Priority;
  completed?: boolean;
}

export interface TimeWindow {
  startMin: number;
  endMin: number;
}

export interface FixedBlock extends TimeWindow {
  id: string;
  title: string;
  kind: 'meal' | 'break' | 'sleep';
}

export interface Template {
  id: DayType;
  version: number;
  name: string;
  workWindows: TimeWindow[];
  fixedBlocks: FixedBlock[];
  targets: Record<Priority, number>;
}

export interface ScheduleBlock extends TimeWindow {
  kind: 'work' | 'meal' | 'break' | 'sleep';
  title: string;
  entryId?: string;
}

export interface UnscheduledItem {
  entryId: string;
  title: string;
  remainingMin: number;
  reason: string;
}

export interface Schedule {
  id: string;
  date: string;
  templateId: DayType;
  productivity: Priority;
  blocks: ScheduleBlock[];
  unscheduled: UnscheduledItem[];
  scheduledMin: number;
  targetMin: number;
  generatedAt: string;
}
