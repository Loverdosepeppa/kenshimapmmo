import {
  Compass,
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
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n, type MessageKey } from '@/i18n';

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
  { id: 'share', Icon: Share2, title: 'help.share.title', body: 'help.share.body' },
  { id: 'customize', Icon: Palette, title: 'help.customize.title', body: 'help.customize.body' },
];

export function HelpDialog() {
  const open = useSettingsStore((s) => s.helpOpen);
  const setOpen = useSettingsStore((s) => s.setHelpOpen);
  const { t } = useI18n();
  const titleId = useId();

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
                  <p className="mt-1 text-[13px] leading-relaxed text-ochre">{t(body)}</p>
                </div>
              </section>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
