import { describe, expect, it } from 'vitest';
import { createMarker, draftAt, parseStoredMarker } from './marker';

describe('police de libellé disparue du catalogue', () => {
  const marker = createMarker({ ...draftAt({ u: 0.4, v: 0.6 }), name: 'Camp' });

  it('garde le marqueur et revient à la police globale', () => {
    const parsed = parseStoredMarker({ ...marker, labelFont: 'police-disparue' });
    if (!parsed.ok) throw new Error(parsed.reason.key);
    expect(parsed.marker.labelFont).toBeUndefined();
    expect(parsed.marker.name).toBe('Camp');
  });

  it('conserve une police connue et l’absence de police', () => {
    const known = parseStoredMarker({ ...marker, labelFont: 'noto-sans' });
    expect(known.ok && known.marker.labelFont).toBe('noto-sans');
    const absent = parseStoredMarker(marker);
    expect(absent.ok && absent.marker.labelFont).toBeUndefined();
  });
});
