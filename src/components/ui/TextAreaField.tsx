import type { TextareaHTMLAttributes } from 'react';

type TextAreaFieldProps = { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>;

// A labelled textarea; every other prop goes to the textarea.
export default function TextAreaField({ label, ...props }: TextAreaFieldProps) {
  return (
    <label>
      {label}
      <textarea dir="auto" {...props} />
    </label>
  );
}
