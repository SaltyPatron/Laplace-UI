import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, Clapperboard, Feather, GitBranch, Globe2, Mic } from 'lucide-react'
import { defaultClient, useResource, workspaceApi } from '@laplace/sdk'
import { AppChrome, CommandBar } from '@laplace/ui'
import Desk from './studio/Desk'
import { Stage } from './studio/Interview'
import { syncWriterIdentity } from './WriterHost'
import { WriterProvider } from './WriterContext'
import { ProductionPage, StagePage, StudiosPage, TimelinesPage, WorldPage } from './WriterPages'
import './writer.css'

export function WriterApp() {
  const location = useLocation()
  const navigate = useNavigate()
  const [cmdOpen, setCmdOpen] = useState(false)

  const me = useResource({ key: 'writer:auth-me', read: (signal) => workspaceApi.me({ signal }) })
  const userId = me.data?.user?.id ?? null
  const account = useResource({
    key: `writer:auth-account:${userId ?? 'anon'}`,
    enabled: Boolean(userId),
    read: (signal) => workspaceApi.account({ signal }),
  })

  useEffect(() => {
    syncWriterIdentity(account.data?.tenantId, userId)
  }, [account.data?.tenantId, userId])

  const path = location.pathname
  if (path.startsWith('/writer/stage') && location.hash.length > 1) {
    return (
      <div className="writerWorkspace">
        <div className="writerPage">
          <Stage />
        </div>
      </div>
    )
  }

  const navItems = [
    { id: 'desk', label: 'Desk', href: '/writer', icon: <Feather size={16} />, active: path === '/writer' || path === '/writer/' },
    { id: 'production', label: 'Production', href: '/writer/production', icon: <Clapperboard size={16} />, active: path.startsWith('/writer/production') },
    { id: 'world', label: 'World & Claims', href: '/writer/world', icon: <Globe2 size={16} />, active: path.startsWith('/writer/world') },
    { id: 'timelines', label: 'Timelines', href: '/writer/timelines', icon: <GitBranch size={16} />, active: path.startsWith('/writer/timelines') },
    { id: 'stage', label: 'Interview Stage', href: '/writer/stage', icon: <Mic size={16} />, active: path.startsWith('/writer/stage') },
    { id: 'studios', label: 'Library & Export', href: '/writer/studios', icon: <BookOpen size={16} />, active: path.startsWith('/writer/studios') },
  ]

  const handleNav = (href: string) => {
    if (href === '/writer' || href.startsWith('/writer/')) {
      navigate(href)
      return
    }
    window.location.href = href
  }

  return (
    <WriterProvider>
      <AppChrome
        currentAppId="writer"
        navItems={navItems}
        onOpenCommandBar={() => setCmdOpen(true)}
        onNavigate={handleNav}
        onSaveThemeToSubstrate={async (theme) => {
          const res = await defaultClient.admitTheme(theme)
          return { contentId: res.content_id || res.file_id }
        }}
      >
        <Routes>
          <Route path="/writer" element={<div className="writerWorkspace" data-workspace-fill=""><Desk /></div>} />
          <Route path="/writer/production" element={<ProductionPage />} />
          <Route path="/writer/world" element={<WorldPage />} />
          <Route path="/writer/timelines" element={<TimelinesPage />} />
          <Route path="/writer/stage" element={<StagePage />} />
          <Route path="/writer/studios" element={<StudiosPage />} />
          <Route path="*" element={<Navigate to="/writer" replace />} />
        </Routes>
      </AppChrome>

      <CommandBar
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onSelectHref={handleNav}
        onSelectEntity={(id) => { window.location.href = `/entity/${id.toLowerCase()}` }}
        actions={[
          { id: 'desk', label: 'Scriptwriter Desk', category: 'Scriptwriter', href: '/writer' },
          { id: 'production', label: 'Production Board & Takes', category: 'Scriptwriter', href: '/writer/production' },
          { id: 'world', label: 'World Book, Claims & Continuity', category: 'Scriptwriter', href: '/writer/world' },
          { id: 'timelines', label: 'Story Timelines & Laplace Editions', category: 'Scriptwriter', href: '/writer/timelines' },
          { id: 'stage', label: 'Cast Interview & Audience Stage', category: 'Scriptwriter', href: '/writer/stage' },
          { id: 'studios', label: 'Projects, Import & Export', category: 'Scriptwriter', href: '/writer/studios' },
          { id: 'laplace', label: 'Open Laplace Core', category: 'Product', href: '/' },
          { id: 'chess', label: 'Open Laplace Chess', category: 'Product', href: '/chess' },
          { id: 'arena', label: 'Open Arena & Events', category: 'Product', href: '/arena' },
          { id: 'dev', label: 'Open Developer Portal', category: 'Product', href: '/developers' },
          { id: 'admin', label: 'Open Admin Portal', category: 'Operations', href: '/admin' },
        ]}
      />
    </WriterProvider>
  )
}
