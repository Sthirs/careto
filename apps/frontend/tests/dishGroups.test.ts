import { describe, expect, it } from 'vitest';

import { filterDishGroups, groupDishes, isPaused } from '@/lib/dishGroups';
import type { Dish } from '@/types/dish';

const dish = (id: string, overrides: Partial<Dish> = {}): Dish => ({
  id,
  name: id,
  imageUrl: null,
  pausedUntil: null,
  lastAddedAt: null,
  inList: false,
  ingredients: [],
  ...overrides,
});

const ids = (dishes: Dish[]) => dishes.map((d) => d.id);

describe('groupDishes', () => {
  it('sorts suggested dishes by rotation: never added first, then least recently added, then name', () => {
    const groups = groupDishes(
      [
        dish('Risotto', { lastAddedAt: '2026-10-01T10:00:00Z' }),
        dish('Minestrone'),
        dish('Curry', { lastAddedAt: '2026-09-01T10:00:00Z' }),
        dish('Farro'),
      ],
      '2026-10-26',
      'en',
    );
    expect(ids(groups.suggested)).toEqual(['Farro', 'Minestrone', 'Curry', 'Risotto']);
  });

  it('keeps in-list dishes out of Suggested and Paused, sorted by name', () => {
    const groups = groupDishes(
      [dish('Pizza', { inList: true }), dish('Lasagna', { inList: true, pausedUntil: '2026-12-01' })],
      '2026-10-26',
      'en',
    );
    expect(ids(groups.inList)).toEqual(['Lasagna', 'Pizza']);
    expect(groups.suggested).toEqual([]);
    expect(groups.paused).toEqual([]);
  });

  it('pauses until the date has passed, soonest to resume first', () => {
    const groups = groupDishes(
      [
        dish('Late', { pausedUntil: '2026-12-01' }),
        dish('Soon', { pausedUntil: '2026-11-01' }),
        dish('Today', { pausedUntil: '2026-10-26' }),
        dish('Over', { pausedUntil: '2026-10-01' }),
      ],
      '2026-10-26',
      'en',
    );
    expect(ids(groups.paused)).toEqual(['Soon', 'Late']);
    expect(ids(groups.suggested)).toEqual(['Over', 'Today']);
  });

  it('isPaused compares calendar dates', () => {
    expect(isPaused(dish('a', { pausedUntil: '2026-10-27' }), '2026-10-26')).toBe(true);
    expect(isPaused(dish('a', { pausedUntil: '2026-10-26' }), '2026-10-26')).toBe(false);
    expect(isPaused(dish('a'), '2026-10-26')).toBe(false);
  });
});

describe('filterDishGroups', () => {
  const groups = groupDishes(
    [
      dish('Pollo al limone'),
      dish('Pasta al pomodoro', { inList: true }),
      dish('Penne all\'arrabbiata', { lastAddedAt: '2026-09-01T10:00:00Z' }),
      dish('Lasagna', { pausedUntil: '2999-01-01' }),
      dish('Caffè latte'),
    ],
    '2026-10-26',
    'en',
  );

  it('keeps every dish for a blank query', () => {
    expect(filterDishGroups(groups, '   ')).toEqual(groups);
  });

  it('matches case- and accent-insensitively, in every section', () => {
    expect(ids(filterDishGroups(groups, 'CAFFE').suggested)).toEqual(['Caffè latte']);
    const la = filterDishGroups(groups, 'la');
    expect(ids(la.paused)).toEqual(['Lasagna']);
    expect(ids(la.inList)).toEqual([]);
  });

  it('matches word prefixes and keeps each section in its own order', () => {
    const p = filterDishGroups(groups, 'p');
    expect(ids(p.inList)).toEqual(['Pasta al pomodoro']);
    // Rotation order: never added first, then least recently added.
    expect(ids(p.suggested)).toEqual(['Pollo al limone', "Penne all'arrabbiata"]);
    expect(ids(filterDishGroups(groups, 'al lim').suggested)).toEqual(['Pollo al limone']);
  });

  it('returns empty sections when nothing matches', () => {
    expect(filterDishGroups(groups, 'sushi')).toEqual({ inList: [], suggested: [], paused: [] });
  });
});
