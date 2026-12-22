import {
  Compass,
  Flag,
  Handshake,
  Landmark,
  MapPinPlus,
  Palette,
  Share2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useId } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { GAME_LOCATIONS } from '@/data/game/loadLocations';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n, type MessageKey, type MessageParams } from '@/i18n';
import { formatShortcutLabel } from '@/lib/shortcuts/whitelist';

// La carte recentre toujours sur « 0 » (map/viewport/keyboard.ts) : l'aide le cite déjà.
const MAP_RECENTER_KEY = '0';

const SECTIONS: readonly {
  id: string;
  Icon: LucideIcon;
  title: MessageKey;
  body: MessageKey;
}[] = [
  { id: 'nav', Icon: Compass, title: 'help.nav.title', body: 'help.nav.body' },
  { id: 'locations', Icon: Landmark, title: 'help.locations.title', body: 'help.locations.body' },
  { id: 'markers', Icon: MapPinPlus, title: 'help.markers.title', body: 'help.markers.body' },
  {
    id: 'multiplayer',
    Icon: Users,
    title: 'help.multiplayer.title',
    body: 'help.multiplayer.body',
  },
  {
    id: 'gameFactions',
    Icon: Flag,
    title: 'help.gameFactions.title',
    body: 'help.gameFactions.body',
  },
  { id: 'diplomacy', Icon: Handshake, title: 'help.diplomacy.title', body: 'help.diplomacy.body' },
  { id: 'share', Icon: Share2, title: 'help.share.title', body: 'help.share.body' },
  { id: 'customize', Icon: Palette, title: 'help.customize.title', body: 'help.customize.body' },
];

/** Rappel « (ou la touche M) » : vide si le raccourci est désactivé ou déjà cité par le texte. */
function shortcutHint(
  t: (key: MessageKey, params?: MessageParams) => string,
  key: MessageKey,
  enabled: boolean,
  binding: string | null,
  alreadyCited?: string,
): string {
  if (!enabled || !binding || binding === alreadyCited) return '';
  return t(key, { key: formatShortcutLabel(binding, t) });
}

export function HelpDialog() {
  const open = useSettingsStore((s) => s.helpOpen);
  const setOpen = useSettingsStore((s) => s.setHelpOpen);
  const shortcuts = useSettingsStore((s) => s.shortcuts);
  const { t } = useI18n();
  const titleId = useId();

  const params: Partial<Record<MessageKey, MessageParams>> = {
    'help.nav.body': {
      recenterHint: shortcutHint(
        t,
        'help.nav.recenterHint',
        shortcuts.enabled,
        shortcuts.bindings.recenterMap,
        MAP_RECENTER_KEY,
      ),
    },
    'help.locations.body': { count: GAME_LOCATIONS.length },
    'help.markers.body': {
      addHint: shortcutHint(
        t,
        'help.markers.addHint',
        shortcuts.enabled,
        shortcuts.bindings.toggleAddMode,
      ),
    },
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[85vh] w-[min(94vw,44rem)] max-w-none flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-rule px-5 py-4">
          <DialogTitle id={titleId}>{t('help.title')}</DialogTitle>
          <DialogDescription>{t('help.intro')}</DialogDescription>
        </DialogHeader>
        <div
          role="region"
          aria-labelledby={titleId}
          tabIndex={0}
          data-slot="help-body"
          className="scrollbar-themed min-h-0 flex-1 overflow-y-auto px-5 py-4 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <div className="grid gap-5">
            {SECTIONS.map(({ id, Icon, title, body }) => (
              <section key={id} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3">
                <Icon aria-hidden="true" className="mt-0.5 size-5 text-rust" />
                <div>
                  <h3 className="text-sm font-semibold text-sand">{t(title)}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-ochre">
                    {t(body, params[body])}
                  </p>
                </div>
              </section>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
