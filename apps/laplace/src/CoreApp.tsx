import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Compass, Feather, FolderKanban, GitCompare, MessageSquare, Orbit, Settings } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { AppChrome, CommandBar } from '@laplace/ui';
import { AccountPage } from './pages/AccountPage.js';
import { AskPage } from './pages/AskPage.js';
import { ComparePage } from './pages/ComparePage.js';
import { DiscoverPage } from './pages/DiscoverPage.js';
import { EntitySheetPage } from './pages/EntitySheetPage.js';
import { ExploreHubPage } from './pages/ExploreHubPage.js';
import { NotFoundPage } from './pages/NotFoundPage.js';
import { WorkspacePage } from './pages/WorkspacePage.js';
import { SavedReceiptsPage } from './pages/SavedReceiptsPage.js';
import { WriterPage } from './pages/WriterPage.js';

function ExternalProductRedirect({ to }: { to: string }) {
  const { pathname, search, hash } = useLocation();
  const suffix = pathname.replace(/^\/[^/]*/, '');
  useEffect(() => {
    window.location.replace(to + suffix + search + hash);
  }, [to, suffix, search, hash]);
  return null;
}

function WalkRoute() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  if (['turn', 'session', 'turn_id', 'response_id'].some((key) => params.has(key))) {
    return <SavedReceiptsPage key={search} search={search} />;
  }
  return <AskPage key={search} initialMode="trace" />;
}

function TopicRedirect() {
  const { ref } = useParams();
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  if (ref && /^[a-f0-9]{32}$/i.test(ref)) {
    return <Navigate to={{ pathname: '/entity/' + ref.toLowerCase(), search, hash }} replace />;
  }
  if (ref) params.set('q', ref);
  return <Navigate to={{ pathname: '/query', search: params.toString(), hash }} replace />;
}

export function CoreApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const [cmdOpen, setCmdOpen] = useState(false);

  const path = location.pathname;

  const navItems = [
    { id: 'discover', label: 'Discover', href: '/', icon: <Compass size={16} />, active: path === '/' || path === '/query' || path.startsWith('/entity') },
    { id: 'ask', label: 'Ask & Proof', href: '/ask', icon: <MessageSquare size={16} />, active: path.startsWith('/ask') || path.startsWith('/chat') || path === '/forward-proof' || path === '/explore/walk' },
    { id: 'explore', label: 'Glome & Highway', href: '/explore', icon: <Orbit size={16} />, active: (path.startsWith('/explore') && path !== '/explore/walk') || path.startsWith('/unicode') },
    { id: 'compare', label: 'Compare', href: '/compare', icon: <GitCompare size={16} />, active: path.startsWith('/compare') },
    { id: 'writer', label: 'Scriptwriter', href: '/writer', icon: <Feather size={16} />, active: path.startsWith('/writer') },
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
        currentAppId="laplace"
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
          <Route path="/query" element={<DiscoverPage />} />
          <Route path="/entity/:idHex" element={<EntitySheetPage />} />
          <Route path="/ask" element={<AskPage />} />
          <Route path="/chat" element={<AskPage />} />
          <Route path="/forward-proof" element={<WalkRoute />} />
          <Route path="/explore/walk" element={<WalkRoute />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/explore/notfound/:ref" element={<NotFoundPage />} />
          <Route path="/explore/*" element={<ExploreHubPage />} />
          <Route path="/unicode" element={<ExploreHubPage defaultTab="unicode" />} />
          <Route path="/topic/:ref?" element={<TopicRedirect />} />
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/data" element={<WorkspacePage />} />
          <Route path="/foundry" element={<WorkspacePage defaultTab="foundry" />} />
          <Route path="/code" element={<WorkspacePage defaultTab="code" />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/settings" element={<AccountPage />} />
          <Route path="/billing/*" element={<AccountPage />} />
          <Route path="/writer/*" element={<WriterPage />} />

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
          { id: 'explore', label: '3D S³ Glome, 1.1M Unicode & Highway', category: 'Core', href: '/explore' },
          { id: 'compare', label: 'Compare Matchup & 4D Curve', category: 'Core', href: '/compare' },
          { id: 'writer', label: 'Open Native Scriptwriter Studio', category: 'Core', href: '/writer' },
          { id: 'chess', label: 'Open Laplace Chess', category: 'Product', href: '/chess' },
          { id: 'arena', label: 'Open Arena & Events', category: 'Product', href: '/arena' },
          { id: 'dev', label: 'Open Developer Portal', category: 'Product', href: '/developers' },
          { id: 'admin', label: 'Open Admin Portal', category: 'Operations', href: '/admin' },
        ]}
      />
    </>
  );
}
