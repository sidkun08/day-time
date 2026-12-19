import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { createEntry, updateEntry } from '@/lib/api';
import type { Entry, EntryKind, Priority } from '@/lib/types';

interface FormInputProps {
  date: string;
  entry?: Entry | null;
  onCreated: (entry: Entry) => void;
  onCancel?: () => void;
}

const PRIORITIES: Priority[] = ['low', 'medium', 'high'];
const KINDS: EntryKind[] = ['work', 'break'];
const DURATIONS = [20, 40, 60];

function parseStartTime(value: string): number | null {
  const match = value.trim().toUpperCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = match[2] !== undefined ? Number(match[2]) : 0;
  const meridiem = match[3];
  if (minute > 59) return null;

  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    hour = hour % 12;
    if (meridiem === 'PM') hour += 12;
  } else if (hour > 23) {
    return null;
  }

  return hour * 60 + minute;
}

function formatStartInput(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export default function FormInput({ date, entry, onCreated, onCancel }: FormInputProps) {
  const theme = useTheme();
  const editing = Boolean(entry);
  const [title, setTitle] = useState(entry?.title ?? '');
  const [startTime, setStartTime] = useState(
    entry ? formatStartInput(entry.startMin) : ''
  );
  const [duration, setDuration] = useState(entry?.durationMin ?? 20);
  const [durationOpen, setDurationOpen] = useState(false);
  const [kind, setKind] = useState<EntryKind>(entry?.kind ?? 'work');
  const [priority, setPriority] = useState<Priority>(entry?.priority ?? 'medium');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const durationOptions = DURATIONS.includes(duration)
    ? DURATIONS
    : [...DURATIONS, duration];

  const handleSubmit = async () => {
    const trimmed = title.trim();
    const startMin = parseStartTime(startTime);

    if (!trimmed) {
      setError('Enter an event name.');
      return;
    }
    if (startMin === null) {
      setError('Start time must look like 09:30 or 2:15 PM.');
      return;
    }
    if (startMin + duration > 1440) {
      setError('Event must end by 12:00 AM (24:00).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        date,
        title: trimmed,
        startMin,
        durationMin: duration,
        kind,
        priority,
      };
      const saved = entry
        ? await updateEntry(entry.id, payload)
        : await createEntry({ ...payload, completed: false });
      setTitle('');
      setStartTime('');
      setDuration(20);
      setKind('work');
      setPriority('medium');
      onCreated(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundElement }]}>
      <TextInput
        style={[styles.input, { borderColor: theme.textSecondary, color: theme.text }]}
        placeholder="Event name"
        placeholderTextColor={theme.textSecondary}
        value={title}
        onChangeText={setTitle}
      />

      <View style={styles.timeRow}>
        <TextInput
          style={[styles.input, styles.timeInput, { borderColor: theme.textSecondary, color: theme.text }]}
          placeholder="Start (e.g. 09:30)"
          placeholderTextColor={theme.textSecondary}
          value={startTime}
          onChangeText={setStartTime}
        />

        <View style={styles.durationWrapper}>
          <Pressable
            style={[styles.durationButton, { borderColor: theme.textSecondary }]}
            onPress={() => setDurationOpen((open) => !open)}
          >
            <Text style={{ color: theme.text }}>{duration} min ▾</Text>
          </Pressable>
          {durationOpen && (
            <View
              style={[
                styles.dropdownMenu,
                { backgroundColor: theme.background, borderColor: theme.textSecondary },
              ]}
            >
              {durationOptions.map((option) => (
                <Pressable
                  key={option}
                  style={styles.dropdownItem}
                  onPress={() => {
                    setDuration(option);
                    setDurationOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.dropdownText,
                      {
                        color: option === duration ? '#2563EB' : theme.text,
                        fontWeight: option === duration ? '700' : '500',
                      },
                    ]}
                  >
                    {option} min
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>

      <Text style={[styles.label, { color: theme.textSecondary }]}>Type</Text>
      <View style={styles.optionRow}>
        {KINDS.map((option) => {
          const selected = kind === option;
          return (
            <Pressable
              key={option}
              style={[
                styles.chip,
                { borderColor: selected ? '#2563EB' : theme.textSecondary },
                selected && styles.chipSelected,
              ]}
              onPress={() => setKind(option)}
            >
              <Text style={[styles.chipText, { color: selected ? '#fff' : theme.text }]}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.label, { color: theme.textSecondary }]}>Priority (frequency)</Text>
      <View style={styles.optionRow}>
        {PRIORITIES.map((option) => {
          const selected = priority === option;
          return (
            <Pressable
              key={option}
              style={[
                styles.chip,
                { borderColor: selected ? '#2563EB' : theme.textSecondary },
                selected && styles.chipSelected,
              ]}
              onPress={() => setPriority(option)}
            >
              <Text style={[styles.chipText, { color: selected ? '#fff' : theme.text }]}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.buttonRow}>
        <Pressable
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text style={styles.buttonText}>
            {submitting ? 'Saving...' : editing ? 'Save changes' : 'Submit'}
          </Text>
        </Pressable>
        {onCancel && (
          <Pressable style={styles.cancelButton} onPress={onCancel} disabled={submitting}>
            <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Cancel</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10, padding: 12, borderRadius: 10, zIndex: 10 },
  input: {
    height: 40,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 14,
  },
  timeRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  timeInput: { flex: 1 },
  durationWrapper: { position: 'relative', zIndex: 20 },
  durationButton: {
    height: 40,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 100,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 44,
    right: 0,
    minWidth: 120,
    borderWidth: 1,
    borderRadius: 6,
    overflow: 'hidden',
    zIndex: 30,
    elevation: 8,
  },
  dropdownItem: { paddingVertical: 10, paddingHorizontal: 14 },
  dropdownText: { fontSize: 14 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  optionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 16,
  },
  chipSelected: { backgroundColor: '#2563EB' },
  chipText: { fontSize: 13, fontWeight: '600', textTransform: 'capitalize' },
  errorText: { color: '#ff4444', fontSize: 13 },
  buttonRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  button: {
    height: 38,
    backgroundColor: '#2563EB',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  cancelButton: { paddingHorizontal: 12, height: 38, justifyContent: 'center' },
  cancelText: { fontSize: 13, fontWeight: '600' },
});
