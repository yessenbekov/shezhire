import { createBrowserRouter, Navigate } from 'react-router';
import Herds from '@/screens/Herds';
import Herd from '@/screens/Herd';
import Horse from '@/screens/Horse';
import Welcome from '@/screens/Welcome';
import { PublicOnly, RequireAuth, RouteError } from './guards';
import { Shell } from './Shell';

const lazyScreen = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await load()).default });

export const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <RouteError />,
    children: [
      {
        element: <PublicOnly />,
        children: [
          { path: 'welcome', element: <Welcome /> },
          { path: 'login', lazy: lazyScreen(() => import('@/screens/Login')) },
          { path: 'register', lazy: lazyScreen(() => import('@/screens/Register')) },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { index: true, element: <Herds />, handle: { dock: 'herds' } },
          { path: 'herd/:id', element: <Herd />, handle: { dock: 'herds' } },
          { path: 'horse/new', lazy: lazyScreen(() => import('@/screens/HorseForm')) },
          { path: 'horse/:id', element: <Horse />, handle: { dock: 'herds' } },
          { path: 'horse/:id/edit', lazy: lazyScreen(() => import('@/screens/HorseForm')) },
          { path: 'horse/:id/tree', lazy: lazyScreen(() => import('@/screens/Tree')), handle: { dock: 'herds' } },
          { path: 'search', lazy: lazyScreen(() => import('@/screens/Search')), handle: { dock: 'search' } },
          { path: 'reports', lazy: lazyScreen(() => import('@/screens/Reports')), handle: { dock: 'reports' } },
          { path: 'profile', lazy: lazyScreen(() => import('@/screens/Profile')), handle: { dock: 'profile' } },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
