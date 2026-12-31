import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Database, ShieldCheck, Terminal, Users } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { AppChrome } from '@laplace/ui';
import { AdminView, WorkspaceRuntime } from '@laplace/workspaces/admin';

export function AdminApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const search = new URLSearchParams(location.search);
  const tab = search.get('tab') ?? 'overview';

  const navItems = [
    { id: 'overview', label: 'Operator Console', href: '/admin', icon: <ShieldCheck size={16} />, active: location.pathname === '/admin' && tab === 'overview' },
    { id: 'ingest', label: 'Ingest Control & Journal', href: '/admin?tab=ingest', icon: <Database size={16} />, active: tab === 'ingest' },
    { id: 'activity', label: 'Activity & Agents', href: '/admin?tab=activity', icon: <Activity size={16} />, active: tab === 'activity' },
    { id: 'access', label: 'Access & Repair', href: '/admin?tab=access', icon: <Users size={16} />, active: tab === 'access' },
    { id: 'ops', label: 'Operations', href: '/admin?tab=ops', icon: <Terminal size={16} />, active: tab === 'ops' },
  ];

  const handleNav = (href: string) => {
    if (href === '/admin' || href.startsWith('/admin/') || href.startsWith('/admin?')) navigate(href);
    else window.location.href = href;
  };

  return (
    <AppChrome
      currentAppId="admin"
      navItems={navItems}
      onNavigate={handleNav}
      onSaveThemeToSubstrate={async (theme) => {
        const res = await defaultClient.admitTheme(theme);
        return { contentId: res.content_id || res.file_id };
      }}
    >
      <WorkspaceRuntime resetKey={location.key}>
        <Routes>
          <Route path="/admin/*" element={<AdminView />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </WorkspaceRuntime>
    </AppChrome>
  );
}
