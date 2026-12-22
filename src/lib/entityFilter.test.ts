import { describe, expect, it } from 'vitest';
import { filterEntityOptions } from './entityFilter';

describe('filterEntityOptions', () => {
  const options = [
    { id: '1', label: 'caca' },
    { id: '2', label: 'caba' },
    { id: '3', label: 'cata' },
    { id: '4', label: 'cotara' },
    { id: '5', label: 'baba' },
  ];

  it.each([
    { query: '', labels: ['baba', 'caba', 'caca', 'cata', 'cotara'] },
    { query: 'c', labels: ['caba', 'caca', 'cata', 'cotara'] },
    { query: 'ca', labels: ['caba', 'caca', 'cata'] },
    { query: 'ta', labels: ['cata', 'cotara'] },
    { query: 'ba', labels: ['baba', 'caba'] },
    { query: 'zzz', labels: [] },
  ])('filtre et trie les libellés pour la recherche « $query »', ({ query, labels }) => {
    expect(filterEntityOptions(options, [], query).map(({ label }) => label)).toEqual(labels);
  });

  it('place les préfixes avant les autres correspondances, même si leur libellé se trie après', () => {
    const abandon = { id: '6', label: 'abandon' };

    expect(filterEntityOptions([...options, abandon], [], 'ba')).toEqual([
      options[4],
      abandon,
      options[1],
    ]);
  });

  it('ignore la casse, les accents et les espaces superflus', () => {
    const equipe = { id: '6', label: 'Équipe' };

    expect(filterEntityOptions([...options, equipe], [], 'equi')).toEqual([equipe]);
    expect(filterEntityOptions([...options, equipe], [], '  EQUI  ')).toEqual([equipe]);
  });

  it('trie les lettres cyrilliques selon la locale demandée', () => {
    const hora = { id: '1', label: 'Гора' };
    const ganok = { id: '2', label: 'Ґанок' };
    const dim = { id: '3', label: 'Дім' };
    const cyrillicOptions = [dim, ganok, hora];

    expect(filterEntityOptions(cyrillicOptions, [], '', 'uk-UA')).toEqual([hora, ganok, dim]);
    expect(filterEntityOptions(cyrillicOptions, [], '', 'ru-RU')).toEqual([ganok, hora, dim]);
  });

  it('ignore la casse et les diacritiques de la recherche avec la locale turque', () => {
    const isik = { id: '1', label: 'Işık' };
    const ibrahim = { id: '2', label: 'İbrahim' };
    const turkishOptions = [ibrahim, isik];

    expect(filterEntityOptions(turkishOptions, [], 'İ', 'tr-TR')).toEqual([isik, ibrahim]);
    expect(filterEntityOptions(turkishOptions, [], '  İŞIK  ', 'tr-TR')).toEqual([isik]);
  });

  it.each([{ selectedIds: ['2'] }, { selectedIds: new Set(['2']) }])(
    'exclut les identifiants déjà sélectionnés ($selectedIds)',
    ({ selectedIds }) => {
      expect(filterEntityOptions(options, selectedIds, 'ca')).toEqual([options[0], options[2]]);
    },
  );

  it.each(['__proto__', 'constructor', 'prototype'])(
    'traite l’identifiant réservé « %s » comme une chaîne ordinaire',
    (reservedId) => {
      const optionsWithReservedIds = [
        { id: '__proto__', label: 'Entité 1' },
        { id: 'constructor', label: 'Entité 2' },
        { id: 'prototype', label: 'Entité 3' },
        { id: reservedId.toUpperCase(), label: 'Entité 4' },
        { id: `${reservedId}-bis`, label: 'Entité 5' },
        { id: 'toString', label: 'Entité 6' },
      ];
      const expected = optionsWithReservedIds.filter(({ id }) => id !== reservedId);
      const originalPrototype = Object.getOwnPropertyDescriptors(Object.prototype);

      expect(filterEntityOptions(optionsWithReservedIds, [], 'entite')).toEqual(
        optionsWithReservedIds,
      );
      expect(filterEntityOptions(optionsWithReservedIds, [reservedId], 'entite')).toEqual(expected);
      expect(filterEntityOptions(optionsWithReservedIds, new Set([reservedId]), 'entite')).toEqual(
        expected,
      );
      expect(Object.getOwnPropertyDescriptors(Object.prototype)).toEqual(originalPrototype);
    },
  );

  it('trie les libellés numériquement et départage les équivalents par identifiant', () => {
    const equipe10 = { id: 'a', label: 'Équipe 10' };
    const equipe2A = { id: 'b', label: 'équipe 2' };
    const equipe2B = { id: 'c', label: 'Equipe 2' };

    expect(filterEntityOptions([equipe10, equipe2B, equipe2A], [], '  ')).toEqual([
      equipe2A,
      equipe2B,
      equipe10,
    ]);
  });

  it('retourne une liste vide quand aucune option n’est fournie', () => {
    expect(filterEntityOptions([], [], 'c')).toEqual([]);
  });

  it('retourne une liste vide quand toutes les options sont déjà sélectionnées', () => {
    expect(filterEntityOptions(options, ['1', '2', '3', '4', '5'], '')).toEqual([]);
  });
});
