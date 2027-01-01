'use client';

// <select id="pais">: the countries of "Por país".

import type { ReactNode } from 'react';
import { formatCount } from '@/lib/text';
import controls from '@/styles/controls.module.css';
import styles from './CountryPicker.module.css';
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
      className={`${controls.field} ${styles.picker}`}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map(({ code, name, count }) => (
        <option key={code} value={code}>{`${name} (${formatCount(count)})`}</option>
      ))}
    </select>
  );
}
