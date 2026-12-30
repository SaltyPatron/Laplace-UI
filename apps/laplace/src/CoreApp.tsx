import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Compass, FolderKanban, GitCompare, MessageSquare, Settings } from 'lucide-react';
import { defaultClient, useResource, workspaceApi } from '@laplace/sdk';
import { AppChrome, Badge, CommandBar } from '@laplace/ui';
import { AccountPage } from './pages/AccountPage.js';
import { AskPage } from './pages/AskPage.js';
import { ComparePage } from './pages/ComparePage.js';
import { DiscoverPage } from './pages/DiscoverPage.js';
import { EntitySheetPage } from './pages/EntitySheetPage.js';
import { WorkspacePage } from './pages/WorkspacePage.js';

function LegacyEntityRedirect() {
  const { idHex = '' } = useParams();
  return <Navigate to={`/entity/${idHex}`} replace />;
}

function LegacyTopicRedirect() {
  const { ref = '' } = useParams();
  return <Navigate to={`/?q=${encodeURIComponent(ref)}`} replace />;
}

function ExternalProductRedirect({ to }: { to: string }) {
  if (typeof window !== 'undefined') window.location.replace(to);
  return null;
}

export function CoreApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const [cmdOpen, setCmdOpen] = useState(false);
  const me = useResource({ key: 'shell:me', read: (s) => workspaceApi.me({ signal: s }) });

  const path = location.pathname;
  const navItems = [
    { id: 'discover', label: 'Discover', href: '/', icon: <Compass size={16} />, active: path === '/' || path.startsWith('/entity') },
    { id: 'ask', label: 'Ask', href: '/ask', icon: <MessageSquare size={16} />, active: path.startsWith('/ask') },
    { id: 'compare', label: 'Compare', href: '/compare', icon: <GitCompare size={16} />, active: path.startsWith('/compare') },
    { id: 'workspace', label: 'Workspace', href: '/workspace', icon: <FolderKanban size={16} />, active: path.startsWith('/workspace') },
    { id: 'account', label: 'Account & Themes', href: '/account', icon: <Settings size={16} />, active: path.startsWith('/account') },
  ];

  const handleNav = (href: string) => {
    if (/^\/(admin|developers|chess|arena)(\/|$)/.test(href)) {
      window.location.href = href;
      return;
    }
    navigate(href);
  };

  const accountBadge = me.data?.user?.email
    ? me.data.user.email
    : me.data?.devPrincipal
      ? `dev · ${me.data.devPrincipal}`
      : me.data?.principal?.label ?? 'Guest';

  return (
    <>
      <AppChrome
        currentAppId="laplace"
        navItems={navItems}
        accountSlot={<Badge tone={me.data?.authenticated ? 'confirmed' : 'neutral'}>{accountBadge}</Badge>}
        onOpenCommandBar={() => setCmdOpen(true)}
        onNavigate={handleNav}
        onSaveThemeToSubstrate={async (theme) => {
          const res = await defaultClient.admitTheme(theme);
          return { contentId: res.content_id || res.file_id };
        }}
      >
        <Routes>
          <Route path="/" element={<DiscoverPage />} />
          <Route path="/entity/:idHex" element={<EntitySheetPage />} />
          <Route path="/ask" element={<AskPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/account" element={<AccountPage />} />

          {/* Saved-link compatibility redirects (#2112) */}
          <Route path="/explore" element={<Navigate to="/" replace />} />
          <Route path="/explore/entity/:idHex" element={<LegacyEntityRedirect />} />
          <Route path="/topic/:ref" element={<LegacyTopicRedirect />} />
          <Route path="/chat" element={<Navigate to="/ask" replace />} />
          <Route path="/explore/matchup/*" element={<Navigate to="/compare" replace />} />
          <Route path="/explore/shape" element={<Navigate to="/compare" replace />} />
          <Route path="/data" element={<Navigate to="/workspace?tab=data" replace />} />
          <Route path="/foundry" element={<Navigate to="/workspace?tab=foundry" replace />} />
          <Route path="/code" element={<Navigate to="/workspace?tab=code" replace />} />
          <Route path="/settings" element={<Navigate to="/account" replace />} />
          <Route path="/billing/*" element={<Navigate to="/account" replace />} />
          <Route path="/operator" element={<ExternalProductRedirect to="/admin" />} />
          <Route path="/play" element={<ExternalProductRedirect to="/chess/play" />} />
          <Route path="/lab/*" element={<ExternalProductRedirect to="/chess/lab" />} />
          <Route path="/events/*" element={<ExternalProductRedirect to="/arena/events" />} />
          <Route path="/proof" element={<ExternalProductRedirect to="/developers/proofs" />} />
          <Route path="/unicode" element={<ExternalProductRedirect to="/developers/proofs" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppChrome>

      <CommandBar
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onSelectHref={handleNav}
        onSelectEntity={(id) => navigate(`/entity/${id.toLowerCase()}`)}
        actions={[
          { id: 'ask', label: 'Ask Laplace', category: 'Core', href: '/ask' },
          { id: 'compare', label: 'Compare two subjects', category: 'Core', href: '/compare' },
          { id: 'chess', label: 'Open Laplace Chess', category: 'Product', href: '/chess' },
          { id: 'arena', label: 'Open Arena & Events', category: 'Product', href: '/arena' },
          { id: 'dev', label: 'Open Developer Portal', category: 'Product', href: '/developers' },
          { id: 'admin', label: 'Open Admin Portal', category: 'Operations', href: '/admin' },
        ]}
      />
    </>
  );
}
