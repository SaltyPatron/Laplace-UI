import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Feather, FolderKanban, GitCompare, MessageSquare, Orbit, Settings } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { AppChrome, CommandBar } from '@laplace/ui';
import { WorkspaceRuntime, WriterView } from '@laplace/workspaces/writer';
import { AccountPage } from './pages/AccountPage.js';
import { AskPage } from './pages/AskPage.js';
import { ComparePage } from './pages/ComparePage.js';
import { DiscoverPage } from './pages/DiscoverPage.js';
import { EntitySheetPage } from './pages/EntitySheetPage.js';
import { ExploreHubPage } from './pages/ExploreHubPage.js';
import { WorkspacePage } from './pages/WorkspacePage.js';

function ExternalProductRedirect({ to }: { to: string }) {
  if (typeof window !== 'undefined') window.location.replace(to);
  return null;
}

export function CoreApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const [cmdOpen, setCmdOpen] = useState(false);

  const path = location.pathname;
  const isWriter = path.startsWith('/writer');

  const navItems = isWriter
    ? [
        { id: 'writer', label: 'Scriptwriter Desk', href: '/writer', icon: <Feather size={16} />, active: true },
        { id: 'discover', label: 'Back to Discover', href: '/', icon: <Compass size={16} />, active: false },
      ]
    : [
        { id: 'discover', label: 'Discover', href: '/', icon: <Compass size={16} />, active: path === '/' || path.startsWith('/entity') },
        { id: 'ask', label: 'Ask & Proof', href: '/ask', icon: <MessageSquare size={16} />, active: path.startsWith('/ask') || path.startsWith('/chat') },
        { id: 'explore', label: 'Glome & Highway', href: '/explore', icon: <Orbit size={16} />, active: path.startsWith('/explore') || path.startsWith('/unicode') || path.startsWith('/topic') },
        { id: 'compare', label: 'Compare', href: '/compare', icon: <GitCompare size={16} />, active: path.startsWith('/compare') },
        { id: 'workspace', label: 'Vault · Foundry · Code', href: '/workspace', icon: <FolderKanban size={16} />, active: path.startsWith('/workspace') || path.startsWith('/data') || path.startsWith('/foundry') || path.startsWith('/code') },
        { id: 'account', label: 'Account & Themes', href: '/account', icon: <Settings size={16} />, active: path.startsWith('/account') || path.startsWith('/settings') || path.startsWith('/billing') },
      ];

  const handleNav = (href: string) => {
    if (/^\/(admin|developers|chess|arena)(\/|$)/.test(href)) {
      window.location.href = href;
      return;
    }
    navigate(href);
  };

  return (
    <>
      <AppChrome
        currentAppId={isWriter ? 'writer' : 'laplace'}
        navItems={navItems}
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
          <Route path="/chat" element={<AskPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/explore/*" element={<ExploreHubPage />} />
          <Route path="/unicode" element={<ExploreHubPage />} />
          <Route path="/topic/:ref" element={<DiscoverPage />} />
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/data" element={<WorkspacePage />} />
          <Route path="/foundry" element={<WorkspacePage />} />
          <Route path="/code" element={<WorkspacePage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/settings" element={<AccountPage />} />
          <Route path="/billing/*" element={<AccountPage />} />
          <Route
            path="/writer/*"
            element={
              <WorkspaceRuntime resetKey={location.key}>
                <WriterView />
              </WorkspaceRuntime>
            }
          />

          {/* Cross-product routes */}
          <Route path="/operator" element={<ExternalProductRedirect to="/admin" />} />
          <Route path="/play" element={<ExternalProductRedirect to="/chess/play" />} />
          <Route path="/lab/*" element={<ExternalProductRedirect to="/chess/lab" />} />
          <Route path="/events/*" element={<ExternalProductRedirect to="/arena/events" />} />
          <Route path="/proof" element={<ExternalProductRedirect to="/developers/proofs" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppChrome>

      <CommandBar
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onSelectHref={handleNav}
        onSelectEntity={(id) => navigate(`/entity/${id.toLowerCase()}`)}
        actions={[
          { id: 'ask', label: 'Ask Laplace (Forward-Pass Proof)', category: 'Core', href: '/ask' },
          { id: 'explore', label: '4D S³ Glome & Language Highway', category: 'Core', href: '/explore' },
          { id: 'compare', label: 'Compare Matchup & 4D Curve', category: 'Core', href: '/compare' },
          { id: 'writer', label: 'Open Scriptwriter Desk', category: 'Product', href: '/writer' },
          { id: 'chess', label: 'Open Laplace Chess', category: 'Product', href: '/chess' },
          { id: 'arena', label: 'Open Arena & Events', category: 'Product', href: '/arena' },
          { id: 'dev', label: 'Open Developer Portal', category: 'Product', href: '/developers' },
          { id: 'admin', label: 'Open Admin Portal', category: 'Operations', href: '/admin' },
        ]}
      />
    </>
  );
}
