import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import './styles/fonts.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/print.css';
import { router } from './app/router';
import { AuthProvider } from './core/auth';
import { createBackend } from './core/backend';
import { makeI18n } from './core/i18n';
import { PwaProvider } from './core/pwa';
import { ServicesProvider } from './core/services';
import { SettingsProvider } from './core/settings';
import { createKV } from './core/sync/kv';
import { DataStore } from './core/sync/store';
import { ToastProvider } from './core/toast';

const mount = document.getElementById('root')!;
const backend = await createBackend();

if (!backend) {
  const { t } = makeI18n(/^ru\b/i.test(navigator.language) ? 'ru' : 'kk');
  createRoot(mount).render(
    <div className="app"><div className="screen"><div className="scroll"><div className="empty">
      <h3>{t('e_config_t')}</h3><p>{t('e_config_s')}</p>
    </div></div></div></div>,
  );
} else {
  const kv = createKV();
  const store = new DataStore({ backend, kv });
  createRoot(mount).render(
    <StrictMode>
      <ServicesProvider value={{ backend, kv, store }}>
        <AuthProvider>
          <SettingsProvider>
            <ToastProvider>
              <PwaProvider>
                <RouterProvider router={router} />
              </PwaProvider>
            </ToastProvider>
          </SettingsProvider>
        </AuthProvider>
      </ServicesProvider>
    </StrictMode>,
  );
}
