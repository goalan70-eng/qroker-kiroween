import { COMPLETED_CODE_RANGE } from '../../core/types';
import type { PlayerView } from '../../core/view';
import type { HFunction } from '../dom';
import type { Translate } from './card-face';
import { byStanding } from './standings';

const ROUNDS_PER_TABLE = 5;

/** Public scores by reveal batch, with the current game score in the last column. */
export function renderRoundScores(h: HFunction, view: PlayerView, t: Translate): HTMLElement {
  const target = view.rules.completedCodeLimit ?? COMPLETED_CODE_RANGE.default;
  const slots = Math.max(view.history.length, Math.min(target, ROUNDS_PER_TABLE));
  return h('div', { class: 'round-score-sheet' },
    ...Array.from({ length: Math.ceil(slots / ROUNDS_PER_TABLE) }, (_, group) => {
      const first = group * ROUNDS_PER_TABLE;
      const end = Math.min(first + ROUNDS_PER_TABLE, slots);
      return renderRoundTable(h, view, t, first, end, end === slots);
    }),
  );
}

function renderRoundTable(h: HFunction, view: PlayerView, t: Translate, first: number, end: number, showTotal: boolean): HTMLElement {
  const rounds = Array.from({ length: end - first }, (_, i) => first + i);
  return h('table', { class: 'round-scores' },
    h('caption', null, t('reveal.roundScores.caption')),
    h('thead', null, h('tr', null,
      h('th', { attrs: { scope: 'col' } }, t('reveal.points.seat')),
      ...rounds.map(i => h('th', { attrs: { scope: 'col' }, aria: { label: t('reveal.roundScores.round', { n: i + 1 }) } }, i + 1)),
      showTotal ? h('th', { attrs: { scope: 'col' }, class: 'round-scores__total' }, t('reveal.roundScores.total')) : null,
    )),
    h('tbody', null, ...byStanding(view.rules.seats, seat => view.scores[seat.id]).map(seat => h('tr', { attrs: { 'data-seat': seat.id } },
      h('th', { attrs: { scope: 'row' } }, seat.name),
      ...rounds.map(i => h('td', null, view.history[i]?.perPlayer.find(entry => entry.player === seat.id)?.earned ?? '–')),
      showTotal ? h('td', { class: 'round-scores__total' }, view.scores[seat.id]) : null,
    ))),
  );
}
