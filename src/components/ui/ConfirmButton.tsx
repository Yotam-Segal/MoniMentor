import { useState } from 'react';

type ConfirmButtonProps = {
  label: string;
  /** Shown before the buttons while asking. */
  question?: string;
  /** `span` for a quieter question. */
  questionTag?: 'strong' | 'span';
  yesLabel?: string;
  noLabel?: string;
  disabled?: boolean;
  onConfirm: () => void;
};

// A button that asks before it acts: the first click shows "yes" and "no" in its place.
export default function ConfirmButton({
  label,
  question,
  questionTag: Question = 'strong',
  yesLabel = 'כן, למחוק',
  noLabel = 'ביטול',
  disabled,
  onConfirm,
}: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);

  const handleConfirm = () => {
    setAsking(false);
    onConfirm();
  };

  if (!asking) {
    return (
      <button type="button" disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <>
      {question && <Question>{question}</Question>}
      <button type="button" disabled={disabled} onClick={handleConfirm}>
        {yesLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)}>
        {noLabel}
      </button>
    </>
  );
}
