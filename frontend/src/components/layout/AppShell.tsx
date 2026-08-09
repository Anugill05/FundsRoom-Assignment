import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { NavRail } from './NavRail';
import { Topbar } from './Topbar';
import { NAV_GROUPS } from './navConfig';

function resolveTitle(pathname: string): string {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (pathname === item.to || pathname.startsWith(item.to + '/')) return item.label;
    }
  }
  return 'FundsRoom';
}

export function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="app-shell">
      <NavRail open={navOpen} onNavigate={() => setNavOpen(false)} />
      {navOpen && <div className="nav-backdrop" onClick={() => setNavOpen(false)} />}
      <div className="main-column">
        <Topbar title={resolveTitle(location.pathname)} onToggleNav={() => setNavOpen((v) => !v)} />
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
