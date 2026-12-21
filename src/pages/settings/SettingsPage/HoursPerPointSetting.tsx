import type { FocusEvent } from 'react';
import { readHoursPerPoint, saveHoursPerPoint } from '@/lib/hoursPerPoint.ts';
import SettingRow from './SettingRow.tsx';

// How many hours a story point takes, the same value the schedule page changes.
export default function HoursPerPointSetting() {
  // Saved on leaving the field, so a half-typed number is not corrected under the user's hands.
  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    e.target.value = String(saveHoursPerPoint(e.target.value));
  };

  return (
    <SettingRow
      label="שעות עבודה לנקודה"
      hint="לפיהן מחושב העומס בלוח הזמנים, באשף הרעיונות ובהצעת אחראי למשימה."
    >
      <input
        type="number"
        min="0.5"
        max="40"
        step="0.5"
        aria-label="שעות עבודה לנקודה"
        defaultValue={readHoursPerPoint()}
        onBlur={handleBlur}
      />
    </SettingRow>
  );
}
