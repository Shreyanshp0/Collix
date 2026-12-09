import { BookOpen, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../layouts/ThemeWrapper.jsx';

function AuthHeader({ destination = '/login', label = 'Collix sign in' }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <header className="mb-4 flex items-center justify-between">
      <Link to={destination} className="inline-flex w-fit items-center gap-2.5" aria-label={label}>
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primaryText text-background"><BookOpen className="h-4 w-4" aria-hidden="true" /></span>
        <span className="font-serif text-[21px] font-semibold tracking-[-0.04em]">collix</span>
      </Link>
      <button type="button" onClick={toggleTheme} className="quiet-button h-10 w-10 p-0" aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
        {theme === 'light' ? <Moon className="h-[18px] w-[18px]" aria-hidden="true" /> : <Sun className="h-[18px] w-[18px]" aria-hidden="true" />}
      </button>
    </header>
  );
}

export default AuthHeader;
