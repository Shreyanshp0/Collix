import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import PrivateRoute from './components/common/PrivateRoute.jsx';
import MainLayout from './layouts/MainLayout.jsx';
import ThemeWrapper from './layouts/ThemeWrapper.jsx';

const GroupChatPage = lazy(() => import('./pages/GroupChatPage.jsx'));
const GroupsPage = lazy(() => import('./pages/GroupsPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));

function App() {
  return (
    <ThemeWrapper>
      <Suspense fallback={<div role="status" className="flex min-h-[60vh] items-center justify-center text-sm text-secondaryText">Opening your workspace…</div>}>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            element={
              <PrivateRoute>
                <MainLayout />
              </PrivateRoute>
            }
          >
            <Route path="/groups" element={<GroupsPage />} />
            <Route path="/groups/:groupId" element={<GroupChatPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ThemeWrapper>
  );
}

export default App;
