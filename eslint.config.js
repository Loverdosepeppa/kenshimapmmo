import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

const ZONE_MESSAGE = 'Personal markers and game data must remain independent.';

const ENGINE_MESSAGE = 'react-zoom-pan-pinch may only be imported from src/map/viewport.';

function dynamicImportSelectors(segments, message) {
  const zone = `(^|\\W)${segments.join('\\W')}(\\W|$)`;
  return [
    { selector: `ImportExpression[source.value=/${zone}/]`, message },
    { selector: `ImportExpression[source.quasis.0.value.raw=/${zone}/]`, message },
  ];
}

const ENGINE_DYNAMIC_SELECTORS = dynamicImportSelectors(['react-zoom-pan-pinch'], ENGINE_MESSAGE);

// no-restricted-syntax et no-restricted-imports ne se fusionnent pas entre blocs : chaque zone
// réintègre donc l'interdiction du moteur de carte.
function dynamicImportBan(...zones) {
  return [
    'error',
    ...zones.flatMap((segments) => dynamicImportSelectors(segments, ZONE_MESSAGE)),
    ...ENGINE_DYNAMIC_SELECTORS,
  ];
}

const ENGINE_IMPORTS = {
  group: ['react-zoom-pan-pinch', 'react-zoom-pan-pinch/*'],
  message: ENGINE_MESSAGE,
};

const GAME_DATA_IMPORTS = {
  group: ['@/data/game', '@/data/game/*', '**/data/game', '**/data/game/**'],
  message: ZONE_MESSAGE,
};

const GAME_LOCATIONS_IMPORTS = {
  group: [
    '@/features/game-locations',
    '@/features/game-locations/*',
    '**/features/game-locations',
    '**/features/game-locations/**',
    '**/game-locations',
    '**/game-locations/**',
  ],
  message: ZONE_MESSAGE,
};

const MARKERS_IMPORTS = {
  group: [
    '@/features/markers',
    '@/features/markers/*',
    '**/features/markers',
    '**/features/markers/**',
    '**/markers',
    '**/markers/**',
  ],
  message: ZONE_MESSAGE,
};

export default tseslint.config(
  {
    ignores: ['dist', 'coverage', 'neserapaspushsurgithub'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/map/viewport/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [ENGINE_IMPORTS] }],
      'no-restricted-syntax': ['error', ...ENGINE_DYNAMIC_SELECTORS],
    },
  },
  {
    files: ['src/features/markers/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [GAME_DATA_IMPORTS, GAME_LOCATIONS_IMPORTS, ENGINE_IMPORTS] },
      ],
      'no-restricted-syntax': dynamicImportBan(['data', 'game'], ['game-locations']),
    },
  },
  {
    files: ['src/data/game/**', 'src/features/game-locations/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [MARKERS_IMPORTS, ENGINE_IMPORTS] }],
      'no-restricted-syntax': dynamicImportBan(['markers']),
    },
  },
  {
    files: ['src/components/ui/**'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
);
