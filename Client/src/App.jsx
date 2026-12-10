import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import LoadingSpinner from './components/common/LoadingSpinner.jsx';
import PrivateRoute from './components/common/PrivateRoute.jsx';
import useAuth from './hooks/useAuth.jsx';
import MainLayout from './layouts/MainLayout.jsx';
import ThemeWrapper from './layouts/ThemeWrapper.jsx';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';
import CompanySignupPage from './pages/CompanySignupPage.jsx';
import GroupChatPage from './pages/GroupChatPage.jsx';
import GroupsPage from './pages/GroupsPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// Landing, login and signup are for visitors; signed-in users go to their groups.
function PublicOnly({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingSpinner />;
  if (isAuthenticated) return <Navigate to={location.state?.from?.pathname || '/groups'} replace />;
  return children;
}

function App() {
  return (
    <ThemeWrapper>
      <Routes>
        <Route path="/" element={<PublicOnly><LandingPage /></PublicOnly>} />
        <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="/signup" element={<PublicOnly><CompanySignupPage /></PublicOnly>} />
        <Route path="/change-password" element={<PrivateRoute><ChangePasswordPage /></PrivateRoute>} />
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
    </ThemeWrapper>
  );
}

export default App;
