import IconSwap from '@/components/ui/IconSwap.tsx';
import { useState } from 'react';

// "Copy" and "print" for a document an agent wrote.
export default function DocActions({ markdown }: { markdown: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <>
      <button type="button" className={copied ? 'confirmed' : ''} onClick={handleCopy}>
        <IconSwap off="copy" onIcon="check" on={copied} />
        {copied ? 'הועתק' : 'העתק'}
      </button>
      <button type="button" onClick={() => window.print()}>
        הדפס
      </button>
    </>
  );
}
