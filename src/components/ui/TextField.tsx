import type { InputHTMLAttributes } from 'react';

type TextFieldProps = { label: string } & InputHTMLAttributes<HTMLInputElement>;

// A labelled input; every other prop goes to the input.
export default function TextField({ label, ...props }: TextFieldProps) {
  return (
    <label>
      {label}
      <input dir="auto" {...props} />
    </label>
  );
}
