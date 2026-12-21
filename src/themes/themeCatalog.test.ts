import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseCustomTheme } from '@/features/settings/model/settings';
import { contrastRatio } from '@/lib/color';
import { FONT_CATALOG, FONT_ZONE_CSS_VAR, FONT_ZONES, isKnownFontId } from './fontCatalog';
import {
  allThemes,
  applyThemeToDocument,
  buildCustomThemeEntry,
  DEFAULT_THEME_ID,
  getThemeById,
  isKnownThemeId,
  parseThemeCatalog,
  THEME_CATALOG,
  type CustomThemeInput,
} from './themeCatalog';

const HEX = /^#[0-9a-f]{6}$/i;
const REQUIRED_COLOR_TOKENS = [
  '--ink',
  '--ink-raised',
  '--ink-surface',
  '--sand',
  '--ochre',
  '--rust',
  '--rust-contrast',
  '--rule',
  '--rule-strong',
] as const;
const FORBIDDEN_IN_VALUES = [';', '{', '}', '<', '>', '@import', 'expression(', 'javascript:'];

const CUSTOM: CustomThemeInput = {
  id: 'custom-1',
  name: 'Mon thème',
  ink: '#101010',
  inkRaised: '#181818',
  inkSurface: '#202020',
  sand: '#e0d0b0',
  ochre: '#a08050',
  rust: '#c06030',
  ruleStrong: '#806040',
  radiusPx: 6,
  panelOpacity: 0.9,
  defaultFont: 'noto-sans',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('thèmes intégrés', () => {
  it('sont au nombre de huit, avec des identifiants uniques triés par dossier source', () => {
    expect(THEME_CATALOG).toHaveLength(8);
    expect(THEME_CATALOG.map((t) => t.id)).toEqual([
      'theme-0',
      'theme-1',
      'theme-2',
      'theme-3',
      'theme-4',
      'theme-7',
      'theme-8',
      'theme-9',
    ]);
    const folders = THEME_CATALOG.map((t) => t.sourceFolder);
    expect(folders).toEqual([...folders].sort((a, b) => a - b));
    expect(DEFAULT_THEME_ID).toBe('theme-0');
  });

  describe.each(THEME_CATALOG.map((t) => [t.id, t] as const))('%s', (_id, theme) => {
    it('a un nom, un style de sélection et une police connus', () => {
      expect(theme.name.trim()).not.toBe('');
      expect(['fill', 'rail']).toContain(theme.selectionStyle);
      expect(isKnownFontId(theme.defaultFont)).toBe(true);
    });

    it('déclare quatre pastilles de couleur valides', () => {
      expect(theme.swatches).toHaveLength(4);
      for (const swatch of theme.swatches) expect(swatch).toMatch(HEX);
    });

    it('définit toutes les couleurs requises au format #rrggbb', () => {
      for (const token of REQUIRED_COLOR_TOKENS) {
        expect(theme.tokens[token], token).toMatch(HEX);
      }
    });

    it('a un rayon et une opacité de panneau bornés', () => {
      expect(theme.tokens['--radius']).toMatch(/^\d+px$/);
      expect(Number.parseInt(theme.tokens['--radius'] ?? '', 10)).toBeLessThanOrEqual(12);
      const opacity = Number(theme.tokens['--panel-opacity']);
      expect(opacity).toBeGreaterThanOrEqual(0.65);
      expect(opacity).toBeLessThanOrEqual(1);
    });

    it('ne contient aucune valeur capable de sortir de sa déclaration CSS', () => {
      for (const [token, value] of Object.entries(theme.tokens)) {
        expect(token).toMatch(/^--[a-z0-9-]+$/);
        for (const forbidden of FORBIDDEN_IN_VALUES) {
          expect(value.includes(forbidden), `${token} contient ${forbidden}`).toBe(false);
        }
      }
    });

    it('respecte un contraste AA (4,5) pour le texte et pour le bouton principal', () => {
      const t = theme.tokens;
      expect(contrastRatio(t['--sand'] ?? '', t['--ink'] ?? '')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t['--rust'] ?? '', t['--rust-contrast'] ?? '')).toBeGreaterThanOrEqual(
        4.5,
      );
    });
  });
});

describe('contrastRatio', () => {
  it('vaut 21 entre noir et blanc et 1 pour deux couleurs identiques', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#123456', '#123456')).toBe(1);
  });

  it('traite une couleur de longueur invalide comme noire', () => {
    expect(contrastRatio('#fff', '#000000')).toBe(1);
  });
});

describe('buildCustomThemeEntry', () => {
  it('produit un thème personnalisé complet à partir des couleurs', () => {
    const theme = buildCustomThemeEntry(CUSTOM);
    expect(theme).toMatchObject({
      id: 'custom-1',
      name: 'Mon thème',
      isCustom: true,
      author: null,
      workshopId: null,
      selectionStyle: 'fill',
      defaultFont: 'noto-sans',
      swatches: ['#101010', '#181818', '#e0d0b0', '#c06030'],
    });
    expect(theme.tokens['--ink']).toBe('#101010');
    expect(theme.tokens['--rule']).toBe('#806040');
    expect(theme.tokens['--rule-strong']).toBe('#806040');
    expect(theme.tokens['--radius']).toBe('6px');
    expect(theme.tokens['--panel-opacity']).toBe('0.9');
  });

  it('utilise uniquement des jetons que les thèmes intégrés connaissent aussi', () => {
    const builtinTokens = new Set(THEME_CATALOG.flatMap((t) => Object.keys(t.tokens)));
    for (const token of Object.keys(buildCustomThemeEntry(CUSTOM).tokens)) {
      expect(builtinTokens.has(token), token).toBe(true);
    }
  });

  it.each([
    [-5, '0px'],
    [0, '0px'],
    [4.4, '4px'],
    [4.6, '5px'],
    [12, '12px'],
    [99, '12px'],
  ])('borne le rayon %s à %s', (radiusPx, expected) => {
    expect(buildCustomThemeEntry({ ...CUSTOM, radiusPx }).tokens['--radius']).toBe(expected);
  });

  it.each([
    [0, '0.65'],
    [0.5, '0.65'],
    [0.65, '0.65'],
    [0.8, '0.8'],
    [0.123456, '0.65'],
    [1, '1'],
    [5, '1'],
  ])("borne l'opacité %s à %s", (panelOpacity, expected) => {
    expect(buildCustomThemeEntry({ ...CUSTOM, panelOpacity }).tokens['--panel-opacity']).toBe(
      expected,
    );
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])(
    "n'écrit jamais NaNpx ni une opacité invalide (%s)",
    (value) => {
      const theme = buildCustomThemeEntry({ ...CUSTOM, radiusPx: value, panelOpacity: value });
      expect(theme.tokens['--radius']).toBe('4px');
      expect(theme.tokens['--panel-opacity']).toBe('1');
      expect(theme.tokens['--panel-backdrop-filter']).toBe('none');
    },
  );

  it("n'active le flou d'arrière-plan que sous 96 % d'opacité", () => {
    expect(
      buildCustomThemeEntry({ ...CUSTOM, panelOpacity: 0.95 }).tokens['--panel-backdrop-filter'],
    ).toBe('blur(4px)');
    expect(
      buildCustomThemeEntry({ ...CUSTOM, panelOpacity: 0.96 }).tokens['--panel-backdrop-filter'],
    ).toBe('none');
  });

  it('choisit un texte sombre sur une couleur d’accent claire, clair sur une sombre', () => {
    expect(buildCustomThemeEntry({ ...CUSTOM, rust: '#ffffff' }).tokens['--rust-contrast']).toBe(
      '#111111',
    );
    expect(buildCustomThemeEntry({ ...CUSTOM, rust: '#000000' }).tokens['--rust-contrast']).toBe(
      '#f8f5ea',
    );
  });

  it('ne produit que des valeurs sûres pour des entrées validées', () => {
    const theme = buildCustomThemeEntry(CUSTOM);
    for (const [token, value] of Object.entries(theme.tokens)) {
      for (const forbidden of FORBIDDEN_IN_VALUES) {
        expect(value.includes(forbidden), `${token} contient ${forbidden}`).toBe(false);
      }
    }
  });
});

describe('parseCustomTheme (validation des thèmes enregistrés)', () => {
  it('accepte un thème valide et normalise les couleurs en minuscules', () => {
    const parsed = parseCustomTheme({ ...CUSTOM, ink: '#ABCDEF' });
    expect(parsed).toEqual({ ...CUSTOM, ink: '#abcdef' });
  });

  it.each([
    ['injection CSS', { ink: '#000000; background: url(https://evil.example/x)' }],
    ['fonction CSS', { sand: 'url(https://evil.example/x)' }],
    ['nom de couleur', { rust: 'red' }],
    ['format court', { ochre: '#abc' }],
    ['format long', { ruleStrong: '#12345678' }],
    ['sans dièse', { inkRaised: '112233' }],
    ['valeur non texte', { inkSurface: 123456 }],
    ['rayon trop grand', { radiusPx: 13 }],
    ['rayon négatif', { radiusPx: -1 }],
    ['rayon NaN', { radiusPx: Number.NaN }],
    ['opacité trop faible', { panelOpacity: 0.64 }],
    ['opacité trop forte', { panelOpacity: 1.01 }],
    ['identifiant interdit', { id: '__proto__' }],
    ['identifiant interdit (constructor)', { id: 'constructor' }],
    ['identifiant vide', { id: '' }],
    ['nom vide', { name: '   ' }],
    ['nom trop long', { name: 'x'.repeat(41) }],
  ])('refuse : %s', (_label, patch) => {
    expect(parseCustomTheme({ ...CUSTOM, ...patch })).toBeNull();
  });

  it.each([null, undefined, 'texte', 42, [], {}])('refuse la valeur %j', (value) => {
    expect(parseCustomTheme(value)).toBeNull();
  });

  it('ne laisse passer aucune valeur dangereuse jusqu’aux jetons', () => {
    const parsed = parseCustomTheme({ ...CUSTOM, radiusPx: 12, panelOpacity: 0.65 });
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    for (const value of Object.values(buildCustomThemeEntry(parsed).tokens)) {
      for (const forbidden of FORBIDDEN_IN_VALUES) expect(value.includes(forbidden)).toBe(false);
    }
  });
});

describe('recherche de thèmes', () => {
  it('retrouve un thème intégré, puis un thème personnalisé', () => {
    expect(getThemeById('theme-3').id).toBe('theme-3');
    const custom = getThemeById('custom-1', [CUSTOM]);
    expect(custom.id).toBe('custom-1');
    expect(custom.isCustom).toBe(true);
  });

  it('retombe sur le thème par défaut pour un identifiant inconnu ou hérité du prototype', () => {
    expect(getThemeById('absent').id).toBe(DEFAULT_THEME_ID);
    expect(getThemeById('constructor').id).toBe(DEFAULT_THEME_ID);
    expect(getThemeById('__proto__', [CUSTOM]).id).toBe(DEFAULT_THEME_ID);
  });

  it('préfère un thème intégré à un thème personnalisé de même identifiant', () => {
    const shadow = { ...CUSTOM, id: 'theme-0', name: 'Usurpateur' };
    expect(getThemeById('theme-0', [shadow]).name).not.toBe('Usurpateur');
  });

  it('reconnaît les identifiants connus', () => {
    expect(isKnownThemeId('theme-9')).toBe(true);
    expect(isKnownThemeId('theme-5')).toBe(false);
    expect(isKnownThemeId('custom-1')).toBe(false);
    expect(isKnownThemeId('custom-1', [CUSTOM])).toBe(true);
  });

  it('liste les thèmes intégrés suivis des thèmes personnalisés', () => {
    expect(allThemes()).toHaveLength(8);
    const all = allThemes([CUSTOM]);
    expect(all).toHaveLength(9);
    expect(all.at(-1)?.id).toBe('custom-1');
  });
});

describe('applyThemeToDocument', () => {
  function fakeDocument() {
    const setProperty = vi.fn();
    const removeProperty = vi.fn();
    const root = { dataset: {} as Record<string, string>, style: { setProperty, removeProperty } };
    vi.stubGlobal('document', { documentElement: root });
    return { root, setProperty, removeProperty };
  }

  it('retire les jetons du thème précédent absents du nouveau thème (aucune fuite)', () => {
    const { setProperty, removeProperty } = fakeDocument();
    applyThemeToDocument('theme-2');
    expect(setProperty).toHaveBeenCalledWith('--route-dash', expect.any(String));
    removeProperty.mockClear();
    applyThemeToDocument('custom-1', [CUSTOM]);
    expect(removeProperty).toHaveBeenCalledWith('--route-dash');
    const customTokens = Object.keys(buildCustomThemeEntry(CUSTOM).tokens);
    for (const token of customTokens) expect(removeProperty).not.toHaveBeenCalledWith(token);
    removeProperty.mockClear();
    applyThemeToDocument('theme-2');
    expect(removeProperty).not.toHaveBeenCalled();
  });

  it('ne fait rien sans document', () => {
    expect(() => applyThemeToDocument('theme-0')).not.toThrow();
  });

  it('écrit les jetons, la police et les attributs sur la racine', () => {
    const { root, setProperty } = fakeDocument();
    applyThemeToDocument('theme-2');
    const theme = getThemeById('theme-2');
    expect(root.dataset.theme).toBe('theme-2');
    expect(root.dataset.selectionStyle).toBe(theme.selectionStyle);
    for (const [token, value] of Object.entries(theme.tokens)) {
      expect(setProperty).toHaveBeenCalledWith(token, value);
    }
    expect(setProperty).toHaveBeenCalledWith('--font-figtree', expect.stringContaining('PT Sans'));
    for (const zone of FONT_ZONES) {
      expect(setProperty).toHaveBeenCalledWith(FONT_ZONE_CSS_VAR[zone], expect.any(String));
    }
  });

  it('applique les polices choisies par zone et le thème par défaut pour un identifiant inconnu', () => {
    const { root, setProperty } = fakeDocument();
    applyThemeToDocument('inconnu', [], {
      headings: 'jetbrains-mono',
      controls: null,
      lists: null,
      status: null,
      cityLabels: null,
      markerLabels: null,
    });
    expect(root.dataset.theme).toBe(DEFAULT_THEME_ID);
    const mono = FONT_CATALOG.find((f) => f.id === 'jetbrains-mono')?.stack;
    expect(setProperty).toHaveBeenCalledWith(FONT_ZONE_CSS_VAR.headings, mono);
  });
});

describe('parseThemeCatalog', () => {
  it('écarte les entrées invalides et remplace une police inconnue par la police par défaut', () => {
    const [first] = THEME_CATALOG;
    const parsed = parseThemeCatalog([
      { ...first, id: 'theme-x', defaultFont: 'police-disparue' },
      { ...first, id: 'theme-y', swatches: ['#000000'] },
      'pas un thème',
    ]);
    expect(parsed.map((t) => t.id)).toEqual(['theme-x']);
    expect(parsed[0]?.defaultFont).toBe('figtree');
  });
});

describe('polices disparues du catalogue', () => {
  it('garde un thème personnalisé dont la police de base a disparu', () => {
    const theme = parseCustomTheme({ ...CUSTOM, defaultFont: 'police-disparue' });
    expect(theme?.id).toBe('custom-1');
    expect(theme?.defaultFont).toBe('figtree');
  });
});
