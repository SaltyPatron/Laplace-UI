import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Gamepad2, Trophy } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { AppChrome } from '@laplace/ui';
import { ArenaView, EventsView, WorkspaceRuntime } from '@laplace/workspaces/arena';

export function ArenaApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const p = location.pathname;

  const navItems = [
    { id: 'arena', label: 'Substrate Games', href: '/arena', icon: <Gamepad2 size={16} />, active: !p.startsWith('/arena/events') },
    { id: 'events', label: 'Tournaments & Events', href: '/arena/events', icon: <Trophy size={16} />, active: p.startsWith('/arena/events') },
  ];

  const handleNav = (href: string) => {
    if (href === '/arena' || href.startsWith('/arena/')) navigate(href);
    else window.location.href = href;
  };

  return (
    <AppChrome
      currentAppId="arena"
      navItems={navItems}
      onNavigate={handleNav}
      onSaveThemeToSubstrate={async (theme) => {
        const res = await defaultClient.admitTheme(theme);
        return { contentId: res.content_id || res.file_id };
      }}
    >
      <WorkspaceRuntime resetKey={location.key}>
        <Routes>
          <Route path="/arena/events/*" element={<EventsView />} />
          <Route path="/arena/*" element={<ArenaView />} />
          <Route path="*" element={<Navigate to="/arena" replace />} />
        </Routes>
      </WorkspaceRuntime>
    </AppChrome>
  );
}
