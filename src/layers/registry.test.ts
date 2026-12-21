import { describe, expect, it } from 'vitest';
import { layers, layerVisibilityFromSearch, visibleLayers } from './registry';

describe('registre des couches', () => {
  it('déclare chaque couche avec une origine jeu ou utilisateur, triée par profondeur', () => {
    for (const layer of layers) expect(['game', 'user']).toContain(layer.origin);
    const depths = layers.map((layer) => layer.zIndex);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });

  it('ne montre les repères de contrôle que sur demande, en développement', () => {
    expect(visibleLayers().some((layer) => layer.id === 'anchors-debug')).toBe(false);
    expect(layerVisibilityFromSearch('?debug=anchors')).toEqual(
      import.meta.env.DEV ? { 'anchors-debug': true } : {},
    );
    expect(layerVisibilityFromSearch('?debug=autre')).toEqual({});
  });
});
