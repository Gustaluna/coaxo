'use client';

// <select id="pais">. Simple version of P1: P3 owns it.

import type { ReactNode } from 'react';
import { formatCount } from '@/lib/text';
import controls from '@/styles/controls.module.css';
import type { CountryOption } from './countries';

export function CountryPicker({
  options,
  value,
  onChange,
}: {
  options: CountryOption[];
  value: string;
  onChange(code: string): void;
}): ReactNode {
  return (
    <select
      id="pais"
      className={controls.field}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map(({ code, name, count }) => (
        <option key={code} value={code}>{`${name} (${formatCount(count)})`}</option>
      ))}
    </select>
  );
}
