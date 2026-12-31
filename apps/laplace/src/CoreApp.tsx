import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Compass, Feather, FolderKanban, GitCompare, MessageSquare, Orbit, Settings } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { AppChrome, BentoCell, BentoGrid, Button, CommandBar, SheetCard, ThemeStudio } from '@laplace/ui';
import { ChatView } from '@laplace/workspaces/chat';
import { ExploreView, MatchupView, ShapeCompareView } from '@laplace/workspaces/explore';
import { BillingReturnView, BillingView, CodeView, DataView, FoundryView, SettingsView, WorkspaceRuntime } from '@laplace/workspaces/platform';
import { WriterView } from '@laplace/workspaces/writer';
import { DiscoverPage } from './pages/DiscoverPage.js';
import { EntitySheetPage } from './pages/EntitySheetPage.js';

function ExternalProductRedirect({ to }: { to: string }) {
  if (typeof window !== 'undefined') window.location.replace(to);
  return null;
}

function CompareHub() {
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'shape' ? 'shape' : 'matchup';
  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Compare Subjects & 4D Form Trajectories"
          subtitle="Full attested Matchup (consensus & witnesses) + S³ / B⁴ Shape & Fréchet/DTW Trajectory Plot"
          expandable={false}
          actions={
            <>
              <Button size="sm" variant={mode === 'matchup' ? 'primary' : 'secondary'} onClick={() => setParams({ mode: 'matchup' })}>
                Attested Matchup
              </Button>
              <Button size="sm" variant={mode === 'shape' ? 'primary' : 'secondary'} onClick={() => setParams({ mode: 'shape' })}>
                4D Trajectory &amp; Shape
              </Button>
            </>
          }
        >
          {mode === 'matchup' ? <MatchupView /> : <ShapeCompareView />}
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function WorkspaceHub() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'data';
  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Workspace · Data Vault, Foundry & Code"
          subtitle="Upload & admit files, curate corpora / Mold-a-Model, and search workspace code"
          expandable={false}
          actions={
            <>
              <Button size="sm" variant={tab === 'data' ? 'primary' : 'secondary'} onClick={() => setParams({ tab: 'data' })}>
                Data Vault
              </Button>
              <Button size="sm" variant={tab === 'foundry' ? 'primary' : 'secondary'} onClick={() => setParams({ tab: 'foundry' })}>
                Foundry
              </Button>
              <Button size="sm" variant={tab === 'code' ? 'primary' : 'secondary'} onClick={() => setParams({ tab: 'code' })}>
                Code
              </Button>
            </>
          }
        >
          {tab === 'foundry' ? <FoundryView /> : tab === 'code' ? <CodeView /> : <DataView />}
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function AccountHub() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'settings';
  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Account, Billing & Theme Studio"
          subtitle="Workspaces, API keys, plans, royalties, and content-addressed theme palettes"
          expandable={false}
          actions={
            <>
              <Button size="sm" variant={tab === 'settings' ? 'primary' : 'secondary'} onClick={() => setParams({ tab: 'settings' })}>
                Settings &amp; Keys
              </Button>
              <Button size="sm" variant={tab === 'billing' ? 'primary' : 'secondary'} onClick={() => setParams({ tab: 'billing' })}>
                Plans &amp; Royalties
              </Button>
              <Button size="sm" variant={tab === 'themes' ? 'primary' : 'secondary'} onClick={() => setParams({ tab: 'themes' })}>
                Theme Studio
              </Button>
            </>
          }
        >
          {tab === 'billing' ? (
            <BillingView />
          ) : tab === 'themes' ? (
            <ThemeStudio
              onSaveToSubstrate={async (theme) => {
                const res = await defaultClient.admitTheme(theme);
                return { contentId: res.content_id || res.file_id };
              }}
            />
          ) : (
            <SettingsView />
          )}
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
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
        { id: 'explore', label: '3D Glome & Explore', href: '/explore', icon: <Orbit size={16} />, active: path.startsWith('/explore') || path.startsWith('/unicode') || path.startsWith('/topic') },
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
        <WorkspaceRuntime resetKey={location.key}>
          <Routes>
            <Route path="/" element={<DiscoverPage />} />
            <Route path="/entity/:idHex" element={<EntitySheetPage />} />
            <Route path="/ask" element={<ChatView />} />
            <Route path="/chat" element={<ChatView />} />
            <Route path="/compare" element={<CompareHub />} />
            <Route path="/explore/*" element={<ExploreView />} />
            <Route path="/query" element={<ExploreView page="query" />} />
            <Route path="/topic" element={<ExploreView page="topic" />} />
            <Route path="/topic/:ref" element={<ExploreView page="topic" />} />
            <Route path="/unicode" element={<ExploreView page="unicode" />} />
            <Route path="/proof" element={<ExploreView page="proof" />} />
            <Route path="/forward-proof" element={<Navigate to="/explore/walk" replace />} />
            <Route path="/writer/*" element={<WriterView />} />
            <Route path="/workspace" element={<WorkspaceHub />} />
            <Route path="/data" element={<DataView />} />
            <Route path="/foundry" element={<FoundryView />} />
            <Route path="/code" element={<CodeView />} />
            <Route path="/account" element={<AccountHub />} />
            <Route path="/settings" element={<SettingsView />} />
            <Route path="/billing" element={<BillingView />} />
            <Route path="/billing/success" element={<BillingReturnView />} />
            <Route path="/billing/cancel" element={<BillingReturnView />} />

            {/* Cross-product routes */}
            <Route path="/operator" element={<ExternalProductRedirect to="/admin" />} />
            <Route path="/play" element={<ExternalProductRedirect to="/chess/play" />} />
            <Route path="/lab/*" element={<ExternalProductRedirect to="/chess/lab" />} />
            <Route path="/events/*" element={<ExternalProductRedirect to="/arena/events" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </WorkspaceRuntime>
      </AppChrome>

      <CommandBar
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onSelectHref={handleNav}
        onSelectEntity={(id) => navigate(`/entity/${id.toLowerCase()}`)}
        actions={[
          { id: 'ask', label: 'Ask Laplace (Forward-Pass Proof)', category: 'Core', href: '/ask' },
          { id: 'explore', label: '3D S³ Glome, Graph & Highways', category: 'Core', href: '/explore' },
          { id: 'compare', label: 'Compare Matchup & 4D Trajectory', category: 'Core', href: '/compare' },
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
