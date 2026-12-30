import type { ReactNode } from 'react';
import { resolveModalities, type EntityRef, type EntitySheetBootstrap, type ModalityId, type RawEntityDetail } from '@laplace/sdk';

export interface ModalityRenderContext {
  entity: EntitySheetBootstrap;
  raw: RawEntityDetail;
  onSelectEntity?: (entity: EntityRef) => void;
}

export interface ModalityPlugin {
  id: ModalityId;
  label: string;
  description: string;
  renderHero: (ctx: ModalityRenderContext) => ReactNode;
}

const REGISTRY = new Map<ModalityId, ModalityPlugin>();

/**
 * Registers or overrides a modality plugin globally across all Laplace-UI products.
 * New modalities become available everywhere (Discover, Character Sheets, Ask, Developers)
 * with zero per-app edits.
 */
export function registerModality(plugin: ModalityPlugin): void {
  REGISTRY.set(plugin.id, plugin);
}

export function getModalityPlugin(id: ModalityId): ModalityPlugin | undefined {
  return REGISTRY.get(id);
}

export function listRegisteredModalities(): ModalityPlugin[] {
  return [...REGISTRY.values()];
}

export function resolveModalityPlugins(entity: EntitySheetBootstrap): ModalityPlugin[] {
  const ids = resolveModalities(entity);
  const plugins: ModalityPlugin[] = [];
  for (const id of ids) {
    const p = REGISTRY.get(id);
    if (p) plugins.push(p);
  }
  return plugins;
}
