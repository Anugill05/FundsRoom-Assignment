import { NotificationBell } from './NotificationBell';
import { IconMenu } from '../icons';

interface TopbarProps {
  title: string;
  onToggleNav: () => void;
}

export function Topbar({ title, onToggleNav }: TopbarProps) {
  return (
    <header className="topbar">
      <button className="topbar__hamburger" onClick={onToggleNav} aria-label="Toggle navigation">
        <IconMenu />
      </button>
      <div className="topbar__title">{title}</div>
      <div className="topbar__actions">
        <NotificationBell />
      </div>
    </header>
  );
}
