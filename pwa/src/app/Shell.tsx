import { useState } from 'react';
import { Outlet } from 'react-router';
import { ToastHost } from '@/core/toast';
import { Dock } from '@/ui/Dock';
import { AppRootContext } from '@/ui/Sheet';
import { FailNotice } from './FailNotice';

/** The phone-sized frame everything lives in. Sheets and toasts render into it. */
export function Shell() {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  return (
    <AppRootContext.Provider value={root}>
      <div className="app" ref={setRoot}>
        <Outlet />
        <Dock />
        <FailNotice />
        <ToastHost />
      </div>
    </AppRootContext.Provider>
  );
}
