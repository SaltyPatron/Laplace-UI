import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Crown, FlaskConical, Play, Swords } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { AppChrome } from '@laplace/ui';
import { ChessGamePage } from './ChessGamePage.js';
import { ChessHomePage } from './ChessHomePage.js';
import { ChessLabPage, ChessLaplaceGamesPage } from './ChessLabPage.js';
import { ChessPlayPage } from './ChessPlayPage.js';
import { ChessPlayerPage } from './ChessPlayerPage.js';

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
      <Routes>
        <Route path="/chess" element={<ChessHomePage />} />
        <Route path="/chess/" element={<ChessHomePage />} />
        <Route path="/chess/players/:name" element={<ChessPlayerPage />} />
        <Route path="/chess/games/:idHex" element={<ChessGamePage />} />
        <Route path="/chess/laplace" element={<ChessLaplaceGamesPage />} />
        <Route path="/chess/play" element={<ChessPlayPage />} />
        <Route path="/chess/lab/*" element={<ChessLabPage />} />
        <Route path="*" element={<Navigate to="/chess" replace />} />
      </Routes>
    </AppChrome>
  );
}
