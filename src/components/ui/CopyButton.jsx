import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { copyText } from '../../utils/helpers';
import { useToast } from './Toast';

export default function CopyButton({ text, label = 'Copy', iconOnly = false, className = 'btn-ghost' }) {
  const [done, setDone] = useState(false);
  const notify = useToast();

  const onClick = async () => {
    const ok = await copyText(text);
    if (ok) {
      setDone(true);
      notify('Copied to clipboard');
      setTimeout(() => setDone(false), 1500);
    } else {
      notify('Copy failed. Select the text and copy it manually.', 'error');
    }
  };

  const Icon = done ? Check : Copy;
  return (
    <button type="button" onClick={onClick} className={`${className} ${iconOnly ? '!px-2 !py-2' : ''}`} aria-label={iconOnly ? label : undefined}>
      <Icon className="h-4 w-4" aria-hidden="true" />
      {!iconOnly && (done ? 'Copied' : label)}
    </button>
  );
}
