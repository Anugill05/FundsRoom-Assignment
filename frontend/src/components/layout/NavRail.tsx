import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { NAV_GROUPS } from './navConfig';
import { initials } from '../../utils/format';

interface NavRailProps {
  open: boolean;
  onNavigate: () => void;
}

export function NavRail({ open, onNavigate }: NavRailProps) {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <nav className={`nav-rail ${open ? 'open' : ''}`}>
      <div className="nav-rail__brand">
        <div className="nav-rail__brand-mark">FR</div>
        <div className="nav-rail__brand-text">FundsRoom</div>
      </div>

      <div className="nav-rail__groups">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => item.roles.includes(user.role));
          if (items.length === 0) return null;
          return (
            <div key={group.label}>
              <div className="nav-rail__group-label">{group.label}</div>
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) => `nav-rail__link ${isActive ? 'active' : ''}`}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          );
        })}
      </div>

      <div className="nav-rail__footer">
        <div className="nav-rail__avatar">{initials(user.name)}</div>
        <div className="nav-rail__role">{user.role}</div>
        <button className="nav-rail__link" onClick={logout} title="Sign out" style={{ width: '100%' }}>
          <span>Sign out</span>
        </button>
      </div>
    </nav>
  );
}
