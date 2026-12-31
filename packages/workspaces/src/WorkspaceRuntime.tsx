import { Suspense, useEffect, type ReactNode } from 'react';
import { apiGet, setApiWorkspace } from './api/client';
import { AccessOwner } from './auth/access';
import { CodeWorkspace } from './code/CodeWorkspace';
import { UploadProvider } from './data/UploadProvider';
import { ViewErrorBoundary } from './layout/ViewErrorBoundary';
import { useAppStore, type AuthProvider, type AuthUser, type ServicePrincipal } from './store';

/**
 * Hydrates the full domain workspace runtime (auth principal, tenant workspace,
 * RBAC access context, background UploadProvider, and CodeWorkspace) inside
 * any Laplace-UI product shell without duplicating legacy chrome.
 */
export function WorkspaceRuntime({ children, resetKey }: { children: ReactNode; resetKey?: string }) {
  const setAuth = useAppStore((s) => s.setAuth);
  const viewScope = useAppStore((s) => s.authorityRevision);

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!live) return;
      void apiGet<{
        authenticated: boolean;
        user: AuthUser | null;
        providers: AuthProvider[];
        devPrincipal?: string | null;
        principal?: { kind: string; tenantId: string; label?: string | null } | null;
      }>('/v1/auth/me', { signal: controller.signal })
        .then((result) => {
          if (!live) return;
          const service: ServicePrincipal | null =
            result.authenticated &&
            !result.user &&
            result.principal &&
            (result.principal.kind === 'api_key' || result.principal.kind === 'operator')
              ? {
                  kind: result.principal.kind,
                  tenantId: result.principal.tenantId,
                  label: result.principal.label ?? null,
                }
              : null;
          setApiWorkspace(result.authenticated ? (result.user?.tenantId ?? service?.tenantId ?? null) : null);
          setAuth(result.authenticated ? result.user : null, result.providers ?? [], result.devPrincipal ?? null, service);
        })
        .catch(() => {
          /* AppChrome AccountMenu surfaces auth errors cleanly */
        });
    });
    return () => {
      live = false;
      controller.abort();
    };
  }, [setAuth]);

  return (
    <AccessOwner.Provider value={true}>
      <UploadProvider key={viewScope}>
        <ViewErrorBoundary resetKey={resetKey ?? String(viewScope)}>
          <Suspense fallback={<div style={{ padding: '1.5rem' }}>Loading workspace…</div>}>
            <CodeWorkspace key={viewScope}>{children}</CodeWorkspace>
          </Suspense>
        </ViewErrorBoundary>
      </UploadProvider>
    </AccessOwner.Provider>
  );
}
