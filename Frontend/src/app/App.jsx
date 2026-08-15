import React, { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom';
import { router } from './app.routes';
import { useAuth } from '../features/auth/hook/useAuth';

function App() {
  const auth = useAuth();

   
  useEffect(() => {
    auth.getMeHandler().catch(() => {
      // Ignore background auth fetch errors on app startup.
    });
  }, []);

  return <RouterProvider router={router} />;
}

export default App
