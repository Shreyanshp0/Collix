import { BookOpen, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth.jsx';
import { useTheme } from '../../layouts/ThemeWrapper.jsx';
import CurrentGroupDropdown from './CurrentGroupDropdown.jsx';
import NotificationBell from '../notifications/NotificationBell.jsx';
import UserDropdown from './UserDropdown.jsx';

function Navbar() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-[64px] w-full max-w-[1600px] items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link to={isAuthenticated ? '/groups' : '/login'} className="flex shrink-0 items-center gap-2.5" aria-label="Collix home">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primaryText text-background">
            <BookOpen className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="font-serif text-[23px] font-semibold tracking-[-0.04em]">collix</span>
        </Link>

        {isAuthenticated && (
          <>
            <span className="hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
            <Link to="/groups" className="hidden text-sm font-medium text-secondaryText transition-colors hover:text-primaryText sm:block">
              Workspaces
            </Link>
            <div className="min-w-0 flex-1 sm:flex sm:justify-center">
              <CurrentGroupDropdown />
            </div>
          </>
        )}

        {!isAuthenticated && <div className="flex-1" />}

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            className="quiet-button h-10 w-10 p-0"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
          </button>
          {isAuthenticated && <NotificationBell />}
          {isAuthenticated && <UserDropdown />}
          {!isAuthenticated && (
            <Link to="/login" className="text-sm font-medium text-secondaryText hover:text-primaryText">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
