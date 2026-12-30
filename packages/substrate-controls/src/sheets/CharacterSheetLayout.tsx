import type { ReactNode } from 'react';
import type { EntitySheetBootstrap } from '@laplace/sdk';
import { BentoCell, BentoGrid } from '@laplace/ui';
import { IdentityPlate } from '../core/IdentityPlate.js';

export interface CharacterSheetLayoutProps {
  entity: EntitySheetBootstrap;
  heroSlot: ReactNode;
  webSlot: ReactNode;
  meaningsSlot: ReactNode;
  formSlot: ReactNode;
  anatomySlot: ReactNode;
  witnessesSlot: ReactNode;
  onAsk?: (entity: EntitySheetBootstrap) => void;
  onCompare?: (entity: EntitySheetBootstrap) => void;
  onInspectJson?: (entity: EntitySheetBootstrap) => void;
}

/**
 * Universal 12-column Modality Character Sheet ("Bingo Book Page").
 * Presents all four Laplace planes simultaneously without 11-tab silos or Master/Detail splits.
 */
export function CharacterSheetLayout({
  entity,
  heroSlot,
  webSlot,
  meaningsSlot,
  formSlot,
  anatomySlot,
  witnessesSlot,
  onAsk,
  onCompare,
  onInspectJson,
}: CharacterSheetLayoutProps) {
  return (
    <BentoGrid>
      <BentoCell span={12}>
        <IdentityPlate
          entity={entity}
          onAsk={onAsk}
          onCompare={onCompare}
          onInspectJson={onInspectJson}
        />
      </BentoCell>
      <BentoCell span={7}>{heroSlot}</BentoCell>
      <BentoCell span={5}>{webSlot}</BentoCell>
      <BentoCell span={7}>{meaningsSlot}</BentoCell>
      <BentoCell span={5}>{formSlot}</BentoCell>
      <BentoCell span={7}>{anatomySlot}</BentoCell>
      <BentoCell span={5}>{witnessesSlot}</BentoCell>
    </BentoGrid>
  );
}
