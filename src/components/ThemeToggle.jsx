import { Moon } from './Icons';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  return <button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`} title={`Switch to ${dark ? 'light' : 'dark'} mode`}><Moon size={18}/><span>Dark Mode</span><span className={`theme-switch ${dark ? 'on' : ''}`} aria-hidden="true"><i/></span></button>;
}
