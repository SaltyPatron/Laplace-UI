import { useEffect, useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useResource, workspaceApi, type AccountInfo } from '@laplace/sdk';
import { Badge } from '../primitives/Badge.js';
import { Button } from '../primitives/Button.js';
import { Select } from '../primitives/FormControls.js';
import styles from './AccountMenu.module.css';

const INVITATION_STORAGE_KEY = 'laplace.pending-workspace-invitation';

export function hasWorkspaceChoice(account: AccountInfo): boolean {
  return account.workspaces.length !== 1 || account.workspaces[0]?.tenantId !== account.tenantId;
}

/**
 * Shared enterprise OAuth + workspace selector control rendered in AppChrome
 * across all 5 Laplace products. Preserves private #join= invitations across OAuth.
 */
export function AccountMenu() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const me = useResource({
    key: 'shell:auth-me',
    read: (signal) => workspaceApi.me({ signal }),
  });

  const user = me.data?.user ?? null;
  const account = useResource({
    key: `shell:account:${user?.id ?? 'anon'}`,
    enabled: Boolean(user),
    read: (signal) => workspaceApi.account({ signal }),
  });

  useEffect(() => {
    if (!user || typeof window === 'undefined') return;
    try {
      const invitation = sessionStorage.getItem(INVITATION_STORAGE_KEY);
      if (!invitation) return;
      sessionStorage.removeItem(INVITATION_STORAGE_KEY);
      if (!/^[0-9a-f]{64}$/.test(invitation)) return;
      window.history.replaceState(null, '', `/account#join=${invitation}`);
      window.location.reload();
    } catch {
      setError('Could not restore pending invitation.');
    }
  }, [user]);

  const currentUrl =
    typeof window !== 'undefined' ? window.location.pathname + window.location.search + window.location.hash : '/';
  const [destination, fragment = ''] = currentUrl.split('#', 2);
  const invitation = new URLSearchParams(fragment).get('join');

  if (user) {
    const label = user.displayName || user.name || user.email || 'Signed in';
    const initials = label
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
    return (
      <div className={styles.wrap} aria-label="Account">
        <a href="/account" className={styles.userPill} title={user.email || label}>
          <span className={styles.avatar} aria-hidden="true">
            {initials || 'U'}
          </span>
          <span className={styles.userName}>{label}</span>
        </a>
        {account.data && hasWorkspaceChoice(account.data) && (
          <label className={styles.workspace}>
            <Select
              aria-label="Current workspace"
              className={styles.select}
              value={account.data.tenantId}
              disabled={busy}
              onChange={async (e) => {
                setBusy(true);
                setError('');
                try {
                  await workspaceApi.selectWorkspace(e.target.value);
                  window.location.assign(destination || '/');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Workspace switch failed.');
                  setBusy(false);
                }
              }}
            >
              {account.data.workspaces.map((ws) => (
                <option key={ws.tenantId} value={ws.tenantId}>
                  {ws.displayName} · {ws.role}
                </option>
              ))}
            </Select>
          </label>
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          icon={<LogOut size={14} />}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await workspaceApi.logout();
              window.location.assign('/');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Sign out failed.');
              setBusy(false);
            }
          }}
        >
          Sign out
        </Button>
        {error && (
          <span className={styles.error} role="alert">
            {error}
          </span>
        )}
      </div>
    );
  }

  if (me.data?.devPrincipal || me.data?.principal?.label) {
    return (
      <Badge tone="confirmed">
        {me.data.devPrincipal ? `dev · ${me.data.devPrincipal}` : me.data.principal?.label}
      </Badge>
    );
  }

  const providers = me.data?.providers ?? [];
  if (providers.length === 0) {
    return <Badge tone="neutral">Guest</Badge>;
  }

  return (
    <div className={styles.wrap} aria-label="Sign in">
      {providers.map((provider) => {
        const name = provider.displayName || provider.label || provider.id;
        return (
          <a
            key={provider.id}
            href={`${provider.loginUrl}?returnUrl=${encodeURIComponent(destination || '/')}`}
            referrerPolicy="no-referrer"
            onClick={(e) => {
              if (!invitation || !/^[0-9a-f]{64}$/.test(invitation)) return;
              try {
                sessionStorage.setItem(INVITATION_STORAGE_KEY, invitation);
              } catch {
                e.preventDefault();
                setError('Enable session storage to preserve invitation.');
              }
            }}
          >
            <Button variant="secondary" size="sm" icon={<LogIn size={13} />}>
              {name}
            </Button>
          </a>
        );
      })}
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
