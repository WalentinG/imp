import assert from 'node:assert/strict';
import { test } from 'node:test';
import { usesOf } from '../src/cellYield.ts';

const signs = (good: string): string[] => usesOf(good).map((u) => u.sign);

test('карточка клетки: табак идёт в сигары', () => assert.deepEqual(signs('tobacco'), ['cigars']));
test('карточка клетки: зерно — еда рабочим', () => assert.deepEqual(signs('grain'), ['worker:peasant']));
test('карточка клетки: лес — в доски и бумагу', () => assert.deepEqual(signs('timber'), ['lumber', 'paper']));
test('карточка клетки: кони — в войска', () => assert.ok(signs('horses').every((s) => s.startsWith('arm:')) && signs('horses').length > 0));
test('карточка клетки: золото — на рынок', () => assert.deepEqual(signs('gold'), ['money']));
