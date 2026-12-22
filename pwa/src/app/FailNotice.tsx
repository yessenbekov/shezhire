import { useEffect, useRef, useState } from 'react';
import { useStoreState } from '@/core/data';
import { useI18n } from '@/core/i18n';
import { useToast } from '@/core/toast';
import { QueueSheet } from '@/ui/shared';

/** A change the server refused is rolled back on screen, so say so wherever the user is. */
export function FailNotice() {
  const { phase, failed } = useStoreState();
  const toast = useToast();
  const { t } = useI18n();
  const seen = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // The first ready state holds the failures left from earlier visits; only new ones are announced.
    if (phase !== 'ready') { seen.current = null; return; }
    if (seen.current !== null && failed.length > seen.current) {
      toast.show(t('fail_t'), { icon: 'warn', ms: 8000, action: { label: t('fail_open'), run: () => setOpen(true) } });
    }
    seen.current = failed.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, failed.length]);
  return open ? <QueueSheet onClose={() => setOpen(false)} /> : null;
}
