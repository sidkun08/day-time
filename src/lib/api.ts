import type { DayType, Entry, EntryInput, Priority, Schedule, Template } from './types';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(`Could not reach server at ${API_URL}`, 0);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'error' in body
        ? String((body as { error: unknown }).error)
        : `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return body as T;
}

export function getTemplates(): Promise<Template[]> {
  return request<Template[]>('/api/templates');
}

export function updateTemplate(id: DayType, updates: Partial<Template>): Promise<Template> {
  return request<Template>(`/api/templates/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export function getEntries(date?: string): Promise<Entry[]> {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return request<Entry[]>(`/api/entries${query}`);
}

export function createEntry(input: EntryInput): Promise<Entry> {
  return request<Entry>('/api/entries', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateEntry(id: string, updates: Partial<EntryInput>): Promise<Entry> {
  return request<Entry>(`/api/entries/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export function deleteEntry(id: string): Promise<{ deleted: string }> {
  return request<{ deleted: string }>(`/api/entries/${id}`, {
    method: 'DELETE',
  });
}

export async function getSchedule(date: string): Promise<Schedule | null> {
  try {
    return await request<Schedule>(`/api/schedule?date=${encodeURIComponent(date)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export function generateSchedule(date: string, productivity: Priority): Promise<Schedule> {
  return request<Schedule>('/api/schedule/generate', {
    method: 'POST',
    body: JSON.stringify({ date, productivity }),
  });
}
