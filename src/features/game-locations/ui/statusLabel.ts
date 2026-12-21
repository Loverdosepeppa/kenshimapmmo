import type { MessageKey } from '@/i18n';
import { BUILTIN_STATUS_IDS, isBuiltinStatusId } from '@/lib/builtinStatuses';

export const NAMED_BUILTIN_STATUSES = BUILTIN_STATUS_IDS.filter((id) => id !== 'none');

export function statusLabel(status: string, t: (key: MessageKey) => string): string {
  return isBuiltinStatusId(status) ? t(`markers.status.${status}` as MessageKey) : status;
}
