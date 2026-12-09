import { Outlet } from 'react-router-dom';
import Navbar from '../components/common/Navbar.jsx';
import PageContainer from './PageContainer.jsx';

function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <div className="min-h-0 flex-1">
        <PageContainer className="min-h-[calc(100vh-64px)] max-w-[1600px] pb-4 pt-4 sm:pb-6 sm:pt-6">
          <Outlet />
        </PageContainer>
      </div>
    </div>
  );
}

export default MainLayout;
