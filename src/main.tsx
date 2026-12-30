import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { App } from './App';
import { AuthProvider } from './hooks/useAuth';
import { MOTION_DEFAULT_TRANSITION } from './motion/config';
import './styles/app.css';
import './styles/buttons.css';
import './styles/home-redesign.css';

const router = createBrowserRouter([{ path: '*', element: <App /> }]);

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found.');
}

createRoot(rootEl).render(
  <StrictMode>
    <AuthProvider>
      <MotionConfig reducedMotion="user" transition={MOTION_DEFAULT_TRANSITION}>
        <RouterProvider router={router} />
      </MotionConfig>
    </AuthProvider>
  </StrictMode>,
);
