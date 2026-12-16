import type { SelectHTMLAttributes } from 'react';

/** [value, label] pairs. */
export type SelectOptions = [string, string][];

type SelectFieldProps = {
  label: string;
  options: SelectOptions;
} & SelectHTMLAttributes<HTMLSelectElement>;

// A labelled select of [value, label] options; every other prop goes to the select.
export default function SelectField({ label, options, ...props }: SelectFieldProps) {
  return (
    <label>
      {label}
      <select {...props}>
        {options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
