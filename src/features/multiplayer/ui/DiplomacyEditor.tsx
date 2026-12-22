import { RotateCcw, X } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  displayGameFactionName,
  fromGameFactionKey,
  GAME_FACTIONS,
  getGameFaction,
  toGameFactionKey,
} from '@/data/game/gameFactions';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { showNotice } from '@/lib/transientNotice';
import {
  getCanonicalStance,
  getEffectiveStance,
  resolveIncomingRelations,
  resolveOutgoingRelations,
  type EffectiveRelation,
} from '../model/diplomacy';
import { DIPLOMACY_STANCES, multiplayerById, type DiplomacyStance } from '../model/multiplayer';
import { useMultiplayerStore } from '../state/multiplayerStore';
import { openFaction, openGameFaction } from './locateHelper';

const SELECT_CLASS =
  'h-8 min-w-0 rounded-lg border border-input bg-ink-surface px-2 text-sm text-sand outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

const STANCE_ORDER: Record<DiplomacyStance, number> = { war: 0, ally: 1, peace: 2, neutral: 3 };

type Target = { id: string; name: string; color: string };

type Row = {
  toFactionId: string;
  stance: DiplomacyStance;
  source: EffectiveRelation['source'];
  canonicalStance?: DiplomacyStance;
};

function stanceKey(stance: DiplomacyStance): MessageKey {
  return `diplomacy.stance.${stance}` as MessageKey;
}

export function StanceBadge({ stance }: { stance: DiplomacyStance }) {
  const colors = useSettingsStore((s) => s.diplomacyColors);
  const { t } = useI18n();
  const color = stance === 'neutral' ? undefined : colors[stance];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-rule-strong bg-ink px-1.5 text-[12px] leading-5 text-sand">
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full border border-rule-strong"
        style={color ? { backgroundColor: color } : undefined}
      />
      {t(stanceKey(stance))}
    </span>
  );
}

function openTarget(id: string) {
  const stringId = fromGameFactionKey(id);
  if (stringId !== null) openGameFaction(stringId);
  else openFaction(id);
}

function TargetButton({ target }: { target: Target }) {
  return (
    <button
      type="button"
      onClick={() => openTarget(target.id)}
      className="flex min-w-0 flex-1 items-center gap-1.5 rounded-[2px] px-1 py-0.5 text-left text-sm text-sand outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full border border-rule-strong"
        style={{ backgroundColor: target.color }}
      />
      <span className="min-w-0 break-words">{target.name}</span>
    </button>
  );
}

export function DiplomacyEditor({
  fromFactionId,
  onChanged,
}: {
  fromFactionId: string;
  onChanged?(): void;
}) {
  const factions = useMultiplayerStore((s) => s.factions);
  const relations = useMultiplayerStore((s) => s.diplomacyRelations);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();
  const uid = useId();
  const [targetId, setTargetId] = useState('');
  const [stance, setStance] = useState<DiplomacyStance>('war');

  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale]);

  const serverTargets = useMemo(
    () =>
      Object.values(factions)
        .filter((faction) => faction.id !== fromFactionId)
        .map((faction) => ({ id: faction.id, name: faction.name, color: faction.color }))
        .sort((a, b) => collator.compare(a.name, b.name)),
    [factions, fromFactionId, collator],
  );
  const gameTargets = useMemo(
    () =>
      GAME_FACTIONS.filter((faction) => toGameFactionKey(faction.stringId) !== fromFactionId)
        .map((faction) => ({
          id: toGameFactionKey(faction.stringId),
          name: displayGameFactionName(faction, nomenclature, locale),
          color: faction.color,
          tier: faction.tier,
        }))
        .sort(
          (a, b) =>
            Number(a.tier === 'environment') - Number(b.tier === 'environment') ||
            collator.compare(a.name, b.name),
        ),
    [fromFactionId, nomenclature, locale, collator],
  );

  const resolveTarget = (id: string): Target | null => {
    const stringId = fromGameFactionKey(id);
    if (stringId !== null) {
      const faction = getGameFaction(stringId);
      return faction
        ? {
            id,
            name: displayGameFactionName(faction, nomenclature, locale),
            color: faction.color,
          }
        : null;
    }
    const faction = multiplayerById(factions, id);
    return faction ? { id, name: faction.name, color: faction.color } : null;
  };

  const knownIds = useMemo(
    () => [
      ...Object.keys(factions),
      ...GAME_FACTIONS.map((faction) => toGameFactionKey(faction.stringId)),
    ],
    [factions],
  );

  const outgoing = useMemo(() => {
    const rows: Row[] = resolveOutgoingRelations(fromFactionId, relations, knownIds).map(
      (relation) => ({
        toFactionId: relation.toFactionId,
        stance: relation.stance,
        source: relation.source,
        canonicalStance: relation.canonicalStance,
      }),
    );
    for (const relation of Object.values(relations)) {
      if (relation.fromFactionId !== fromFactionId || relation.stance !== 'neutral') continue;
      const canonicalStance = getCanonicalStance(fromFactionId, relation.toFactionId);
      if (canonicalStance === undefined) continue;
      rows.push({
        toFactionId: relation.toFactionId,
        stance: 'neutral',
        source: 'override',
        canonicalStance,
      });
    }
    return rows;
  }, [fromFactionId, relations, knownIds]);

  const incoming = useMemo(
    () =>
      resolveIncomingRelations(fromFactionId, relations, Object.keys(factions)).filter(
        (relation) => relation.fromFactionId !== fromFactionId,
      ),
    [fromFactionId, relations, factions],
  );

  const sortRows = <T extends { stance: DiplomacyStance; target: Target }>(rows: T[]): T[] =>
    rows.sort(
      (a, b) =>
        STANCE_ORDER[a.stance] - STANCE_ORDER[b.stance] ||
        collator.compare(a.target.name, b.target.name),
    );

  const outgoingRows = sortRows(
    outgoing.flatMap((row) => {
      const target = resolveTarget(row.toFactionId);
      return target ? [{ ...row, target }] : [];
    }),
  );
  const incomingRows = sortRows(
    incoming.flatMap((relation) => {
      const target = resolveTarget(relation.fromFactionId);
      return target ? [{ stance: relation.stance, target }] : [];
    }),
  );

  const store = () => useMultiplayerStore.getState();

  const apply = (toFactionId: string, next: DiplomacyStance) => {
    const canonical = getCanonicalStance(fromFactionId, toFactionId);
    if (next === canonical) {
      store().resetDiplomacyRelation(fromFactionId, toFactionId);
    } else {
      const saved = store().setDiplomacyRelation(fromFactionId, toFactionId, next);
      if (!saved && !(next === 'neutral' && canonical === undefined)) {
        showNotice(t('status.saveError'));
        return;
      }
    }
    onChanged?.();
  };

  const reset = (toFactionId: string) => {
    store().resetDiplomacyRelation(fromFactionId, toFactionId);
    onChanged?.();
  };

  const chooseTarget = (id: string) => {
    setTargetId(id);
    if (id === '') return;
    const current = getEffectiveStance(fromFactionId, id, store().diplomacyRelations);
    setStance(current === 'neutral' ? 'war' : current);
  };

  const validTarget = targetId !== '' && resolveTarget(targetId) !== null;

  return (
    <div className="grid gap-3">
      <div className="grid gap-1.5">
        <h4 className="m-0 text-[13px] font-medium text-sand">{t('diplomacy.outgoing')}</h4>
        {outgoingRows.length === 0 ? (
          <p className="m-0 text-sm text-ochre">{t('diplomacy.outgoingEmpty')}</p>
        ) : (
          <ul className="m-0 grid list-none gap-1 p-0">
            {outgoingRows.map((row) => (
              <li
                key={row.toFactionId}
                className="grid gap-0.5 rounded-[2px] border border-rule bg-ink-surface px-1.5 py-1"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <StanceBadge stance={row.stance} />
                  <TargetButton target={row.target} />
                  {row.source === 'override' && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      title={t('diplomacy.reset')}
                      aria-label={t('diplomacy.resetAria', { name: row.target.name })}
                      onClick={() => reset(row.toFactionId)}
                    >
                      <RotateCcw />
                    </Button>
                  )}
                  {row.stance !== 'neutral' && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      title={t('diplomacy.remove')}
                      aria-label={t('diplomacy.removeAria', { name: row.target.name })}
                      onClick={() => apply(row.toFactionId, 'neutral')}
                    >
                      <X />
                    </Button>
                  )}
                </div>
                <span className="pl-1 text-[12px] leading-tight text-ochre">
                  {row.source === 'canonical'
                    ? t('diplomacy.source.canonical')
                    : row.source === 'custom'
                      ? t('diplomacy.source.custom')
                      : t('diplomacy.source.override', {
                          stance: t(stanceKey(row.canonicalStance ?? 'neutral')),
                        })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-1.5 rounded-[2px] border border-rule bg-ink px-2 py-2">
        <span className="text-[13px] text-ochre">{t('diplomacy.editHint')}</span>
        <div className="grid gap-1.5">
          <select
            id={`${uid}-target`}
            aria-label={t('diplomacy.target')}
            value={targetId}
            onChange={(event) => chooseTarget(event.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">{t('diplomacy.targetPlaceholder')}</option>
            {serverTargets.length > 0 && (
              <optgroup label={t('diplomacy.groupServer')}>
                {serverTargets.map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.name}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label={t('diplomacy.groupGame')}>
              {gameTargets.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.name}
                </option>
              ))}
            </optgroup>
          </select>
          <div className="flex items-center gap-1.5">
            <select
              aria-label={t('diplomacy.stanceLabel')}
              value={stance}
              disabled={!validTarget}
              onChange={(event) => {
                const next = DIPLOMACY_STANCES.find((value) => value === event.target.value);
                if (next) setStance(next);
              }}
              className={`${SELECT_CLASS} flex-1`}
            >
              {DIPLOMACY_STANCES.map((value) => (
                <option key={value} value={value}>
                  {t(stanceKey(value))}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!validTarget}
              onClick={() => {
                if (!validTarget) return;
                apply(targetId, stance);
                setTargetId('');
              }}
            >
              {t('diplomacy.apply')}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-1.5">
        <h4 className="m-0 text-[13px] font-medium text-sand">{t('diplomacy.incoming')}</h4>
        {incomingRows.length === 0 ? (
          <p className="m-0 text-sm text-ochre">{t('diplomacy.incomingEmpty')}</p>
        ) : (
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {incomingRows.map((row) => (
              <li key={row.target.id} className="flex min-w-0 items-center gap-1.5">
                <StanceBadge stance={row.stance} />
                <TargetButton target={row.target} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
