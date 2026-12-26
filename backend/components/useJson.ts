'use client';
import { useState } from 'react';

const files = new Map<string, Promise<unknown>>();

export function loadJson<T>(url: string): Promise<T> {
  if (!files.has(url)) {
    files.set(url, fetch(url).then(response => {
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      return response.json();
    }).catch(error => {
      files.delete(url); // so the next try can work
      throw error;
    }));
  }
  return files.get(url) as Promise<T>;
}

/** Loads a data file the first time it is needed */
export function useJson<T>(url: string): [T | null, () => void] {
  const [data, setData] = useState<T | null>(null);
  return [data, () => { if (!data) loadJson<T>(url).then(setData, console.error); }];
}
