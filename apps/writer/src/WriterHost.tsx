import { Link } from 'react-router-dom';
import { defaultClient, LaplaceApiError, workspaceApi, useResource } from '@laplace/sdk';
import type { Story } from './studio/story';

export const writerHome = '/writer';
export const showcasePath = '/writer/studios';
export const studioPath = '/account';
export const stagePath = '/writer/stage';

let cachedTenant = 'default';
let cachedIdentity: string[] = ['guest'];

export function syncWriterIdentity(tenant?: string | null, userId?: string | null): void {
  cachedTenant = tenant || 'default';
  cachedIdentity = userId ? ['user', userId] : ['guest'];
}

export function draftKey(): string {
  return 'laplace.writer.v1.' + JSON.stringify([cachedTenant, ...cachedIdentity]);
}

export async function writerRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = '/v1/writer' + path;
  const opts = { signal: init.signal ?? undefined };
  try {
    if (init.method === 'POST' && typeof init.body === 'string') {
      return await defaultClient.postJson<T>(url, JSON.parse(init.body), opts);
    }
    if (init.method || init.body) {
      throw new Error('Unsupported writer operation');
    }
    return await defaultClient.getJson<T>(url, opts);
  } catch (err) {
    if (err instanceof LaplaceApiError && (err.status === 401 || err.status === 403)) {
      throw new Error('Sign in to Laplace to use the substrate. Drafts autosave on this browser.');
    }
    throw err;
  }
}

export function StudioAccess(_props: { books: Story[]; open: (story: Story) => void; fail: (s: string) => void }) {
  const me = useResource({ key: 'writer:me', read: (signal) => workspaceApi.me({ signal }) });
  const account = useResource({
    key: `writer:account:${me.data?.user?.id ?? 'anon'}`,
    enabled: Boolean(me.data?.user),
    read: (signal) => workspaceApi.account({ signal }),
  });
  const tenant = account.data?.tenantId || cachedTenant;
  return (
    <>
      <div className="rule" />
      <small>Laplace · {tenant}</small>
      <a className="link" href="/account">Workspace settings</a>
      <a className="link" href="/billing">Plans and usage</a>
      <Link className="link" to={showcasePath}>For writers &amp; studios</Link>
    </>
  );
}
