import { sameIds } from '@/lib/legacyRefs';
import { MARKER_DEFAULTS, sameTags, type MarkerDraft, type UserMarker } from './marker';

export function isCreateDraftDirty(draft: MarkerDraft): boolean {
  return (
    draft.name.trim() !== '' ||
    draft.description.trim() !== '' ||
    draft.shape !== MARKER_DEFAULTS.shape ||
    draft.color !== MARKER_DEFAULTS.color ||
    draft.size !== MARKER_DEFAULTS.size ||
    draft.category !== MARKER_DEFAULTS.category ||
    draft.status !== MARKER_DEFAULTS.status ||
    draft.icon !== MARKER_DEFAULTS.icon ||
    draft.iconColor !== MARKER_DEFAULTS.iconColor ||
    draft.labelPosition !== undefined ||
    draft.labelSize !== undefined ||
    draft.labelColor !== undefined ||
    draft.labelFont !== undefined ||
    (draft.ownerPlayerIds?.length ?? 0) > 0 ||
    (draft.factionIds?.length ?? 0) > 0 ||
    draft.tags.length > 0
  );
}

export function isEditDraftDirty(draft: MarkerDraft, original: UserMarker): boolean {
  return (
    draft.name !== original.name ||
    draft.description !== original.description ||
    draft.position.u !== original.position.u ||
    draft.position.v !== original.position.v ||
    draft.shape !== original.shape ||
    draft.color !== original.color ||
    draft.size !== original.size ||
    draft.category !== original.category ||
    draft.status !== original.status ||
    draft.icon !== original.icon ||
    draft.iconColor !== original.iconColor ||
    draft.labelPosition !== original.labelPosition ||
    draft.labelSize !== original.labelSize ||
    draft.labelColor !== original.labelColor ||
    draft.labelFont !== original.labelFont ||
    !sameIds(draft.ownerPlayerIds, original.ownerPlayerIds) ||
    !sameIds(draft.factionIds, original.factionIds) ||
    !sameTags(draft.tags, original.tags)
  );
}
