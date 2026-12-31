// «Ведомости»: мировая дипломатия, свои науки и первые находки — и ничего чужого тайного.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { gazetteOf, toWhom } from '../src/gazette.ts';
import { begin, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

const start = (events: GameEvent[]): Party => ({ ...begin(findWorld(1), 'france'), events });

test('Газета: войны, мир и союзы чужих держав — вся мировая дипломатия, о себе — первой', () => {
  const paper = gazetteOf(start([
    { type: 'diplomacy/war', data: { power: 'spain', to: 'england', reason: 'own' } },
    { type: 'diplomacy/peace', data: { power: 'sweden', to: 'denmark' } },
    { type: 'diplomacy/allied', data: { a: 'holland', b: 'portugal' } },
    { type: 'diplomacy/war', data: { power: 'england', to: 'france', reason: 'own' } },
  ]))!;
  assert.deepEqual(paper.world.map((n) => n.head), ['Англия объявила войну нам', 'Испания объявила войну Англии', 'Швеция и Дания: мир', 'Голландия и Португалия: союз']);
  assert.deepEqual(paper.world[1]!.sides, ['spain', 'england']);
  assert.match(paper.line, /^Париж · \d+ год · выпуск \d+$/);
});

test('Газета: тайное чужое не печатают — предложения, чужие науки и разведку; писать не о чем — газеты нет', () => {
  assert.equal(gazetteOf(start([
    { type: 'diplomacy/peaceOffered', data: { power: 'spain', to: 'england' } },
    { type: 'diplomacy/allianceOffered', data: { power: 'spain', to: 'england' } },
    { type: 'technology/learned', data: { power: 'spain', tech: 'seedDrill' } },
    { type: 'civilians/surveyed', data: { power: 'spain', cell: 1, found: 'gold' } },
  ])), null);
});

test('Газета: наука — когда обучились, руда — только впервые', () => {
  const p = start([
    { type: 'technology/learned', data: { power: 'france', tech: 'seedDrill' } },
    { type: 'civilians/surveyed', data: { power: 'france', cell: 1, found: 'coal' } },
  ]);
  const land = p.game.state.modules[CIVILIANS] as CiviliansState;
  const knowing = (found: Record<number, string>): Party => ({ ...p, game: { ...p.game, state: { ...p.game.state, modules: { ...p.game.state.modules, [CIVILIANS]: { ...land, surveys: { ...land.surveys, france: found } } } } } } as Party);
  assert.deepEqual(gazetteOf(knowing({ 1: 'coal' }))!.home.map((n) => n.head), ['Сеялка', 'Найдено впервые: уголь']);
  assert.deepEqual(gazetteOf(knowing({ 1: 'coal', 2: 'coal' }))!.home.map((n) => n.head), ['Сеялка'], 'уголь уже был');
});

test('Газета: кому — по-русски', () => {
  assert.deepEqual(['Англия', 'Генуя', 'Корсика', 'Берн', 'Ирокезы', 'Гуроны', 'Инки', 'Тупи', 'Сиу', 'Майя'].map(toWhom), ['Англии', 'Генуе', 'Корсике', 'Берну', 'Ирокезам', 'Гуронам', 'Инкам', 'Тупи', 'Сиу', 'Майя']);
});

test('Газета: союз и война вслед за союзником — одна заметка (Ы34)', () => {
  const paper = gazetteOf(start([
    { type: 'diplomacy/allied', data: { a: 'england', b: 'france' } },
    { type: 'diplomacy/war', data: { power: 'england', to: 'spain', reason: 'alliance' } },
    { type: 'diplomacy/war', data: { power: 'england', to: 'sweden', reason: 'alliance' } },
  ]))!;
  assert.deepEqual(paper.world.map((n) => [n.head, n.text]), [['Англия и Франция: союз и общая война', 'Грамоты скреплены печатями. Англия вступает в нашу войну. Враги: Испания, Швеция.']]);
});
