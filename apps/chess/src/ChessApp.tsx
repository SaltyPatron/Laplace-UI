import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Crown, FlaskConical, Play, Swords } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { AppChrome } from '@laplace/ui';
import {
  ChessSection,
  ChessView,
  GamePage,
  LabView,
  LaplaceGames,
  PlayerPage,
  WorkspaceRuntime,
} from '@laplace/workspaces/chess';
import { ChessHomePage } from './ChessHomePage.js';

export function ChessApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const p = location.pathname;

  const navItems = [
    { id: 'players', label: 'Leaderboards & DB', href: '/chess', icon: <Crown size={16} />, active: p === '/chess' || p === '/chess/' || p.startsWith('/chess/players') || p.startsWith('/chess/games') },
    { id: 'laplace', label: 'Laplace Games', href: '/chess/laplace', icon: <Swords size={16} />, active: p.startsWith('/chess/laplace') },
    { id: 'play', label: 'Play vs Laplace', href: '/chess/play', icon: <Play size={16} />, active: p.startsWith('/chess/play') },
    { id: 'lab', label: 'Chess Lab & Gauntlet', href: '/chess/lab', icon: <FlaskConical size={16} />, active: p.startsWith('/chess/lab') },
  ];

  const handleNav = (href: string) => {
    if (href === '/chess' || href.startsWith('/chess/')) navigate(href);
    else window.location.href = href;
  };

  return (
    <AppChrome
      currentAppId="chess"
      navItems={navItems}
      onNavigate={handleNav}
      onSaveThemeToSubstrate={async (theme) => {
        const res = await defaultClient.admitTheme(theme);
        return { contentId: res.content_id || res.file_id };
      }}
    >
      <WorkspaceRuntime resetKey={location.key}>
        <ChessSection>
          <Routes>
            <Route path="/chess" element={<ChessHomePage />} />
            <Route path="/chess/" element={<ChessHomePage />} />
            <Route path="/chess/players/:name" element={<PlayerPage />} />
            <Route path="/chess/games/:idHex" element={<GamePage />} />
            <Route path="/chess/laplace" element={<LaplaceGames />} />
            <Route path="/chess/play" element={<ChessView />} />
            <Route path="/chess/lab/*" element={<LabView />} />
            <Route path="*" element={<Navigate to="/chess" replace />} />
          </Routes>
        </ChessSection>
      </WorkspaceRuntime>
    </AppChrome>
  );
}
