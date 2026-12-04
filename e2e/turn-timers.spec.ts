import { expect, selectLanguage, test } from './helpers/game';

test('timer inputs keep only whole seconds up to 1000', async ({ page }) => {
  await page.goto('/');
  for (const phase of ['placement', 'prediction']) {
    const input = page.locator(`#setup-${phase}-seconds`);
    await input.fill('999');
    await input.press('End');
    await input.press('.');
    await expect(input).toHaveValue('999');
    for (const invalid of ['2.5', '2.0', '1e3', '1001']) {
      await input.fill(invalid);
      await expect(input).toHaveValue('999');
    }
    await input.fill('1000');
    await input.press('End');
    await input.press('0');
    await expect(input).toHaveValue('1000');
    await input.press('Tab');
  }
  await page.reload();
  await expect(page.locator('#setup-placement-seconds')).toHaveValue('1000');
  await expect(page.locator('#setup-prediction-seconds')).toHaveValue('1000');
  await page.locator('#setup-start').click();
  await expect(page.locator('.seat-timer.is-running progress')).toHaveAttribute('max', '1000');
});

test('each seat gets its configured placement and prediction clock after handoff', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const place = page.locator('#setup-placement-seconds');
  const guess = page.locator('#setup-prediction-seconds');
  await expect(place).toHaveValue('20');
  await expect(guess).toHaveValue('10');
  await place.fill('7');
  await guess.fill('4');
  await page.locator('#setup-humans-4').check();
  await page.reload();
  await expect(place).toHaveValue('7');
  await expect(guess).toHaveValue('4');
  await page.locator('#setup-seed').fill('1');
  await page.locator('#setup-start').click();

  const timers = page.locator('.seat-timer');
  const atSeat = (seat: string) => page.locator(`.scoreboard-row[data-seat="${seat}"] .seat-timer`);
  const gate = page.locator('#privacy-gate-ack');
  const standings = page.locator('.game-play-info');
  const standingsBox = (await standings.boundingBox())!;
  await expect(timers).toHaveCount(4);
  await expect(atSeat('P0').locator('progress')).toHaveAttribute('max', '7');
  await page.clock.fastForward(3000);
  const club = (rank: string) => page.locator('.hand-card').filter({ hasText: '♣' }).filter({
    has: page.locator('.card-face__rank').filter({ hasText: new RegExp('^' + rank + '$') }),
  });
  await club('6').click();
  await page.locator('.board-cell[data-row="2"][data-col="3"]').click();
  await expect.poll(() => atSeat('P0').locator('progress').evaluate(el => (el as HTMLProgressElement).value)).toBeLessThanOrEqual(4.2);
  await page.locator('.placement-button--confirm').click();

  await expect(gate).toBeVisible();
  await expect(timers).toHaveCount(0);
  await page.clock.fastForward(15000);
  await gate.click();
  await expect(atSeat('P1').locator('progress')).toHaveAttribute('max', '7');
  await expect(atSeat('P1')).toContainText('7s');
  await club('4').click();
  await page.locator('.board-cell[data-row="2"][data-col="4"]').click();
  await page.locator('.placement-button--rotate').click();
  await page.locator('.placement-button--confirm').click();

  for (const seat of ['P0', 'P1', 'P2', 'P3']) {
    if (await gate.count()) await gate.click();
    await expect(atSeat(seat).locator('progress')).toHaveAttribute('max', '4');
    const formTimer = page.locator('.guess-heading [role=timer]');
    await expect(formTimer).toBeVisible();
    await expect(formTimer).toHaveText(await atSeat(seat).locator('.seat-time-left').innerText());
    await page.locator('.guess-input').fill('28');
    if (seat === 'P0') {
      await page.locator('#guess-submit').click();
    } else {
      await page.clock.fastForward(5000);
      await expect(formTimer).toHaveCount(0);
    }
  }
  await expect(page.locator('#reveal-continue')).toBeVisible();
  const revealBox = (await page.locator('.game-main-slot').boundingBox())!;
  const frameBox = (await page.locator('#app').boundingBox())!;
  const boardBox = (await page.locator('.board-frame').boundingBox())!;
  expect(Math.abs(revealBox.x + revealBox.width / 2 - (frameBox.x + boardBox.x) / 2)).toBeLessThan(1);
  expect(revealBox.x).toBeCloseTo(standingsBox.x, 0);
  expect(revealBox.width).toBeCloseTo(standingsBox.width, 0);
  expect(revealBox.y + revealBox.height / 2).toBeCloseTo(standingsBox.y + standingsBox.height / 2, 0);
  await expect(standings).toBeHidden();
  await expect(page.locator('.board-lens')).toBeVisible();
  const centerX = async (selector: string) => {
    const box = (await page.locator(selector).boundingBox())!;
    return box.x + box.width / 2;
  };
  const revealCenter = await centerX('.reveal-content');
  expect(await centerX('.reveal-code')).toBeCloseTo(revealCenter, 0);
  expect(await centerX('.reveal-card-detail')).toBeCloseTo(revealCenter, 0);
  await expect(timers).toHaveCount(0);
  const earned = page.locator('.reveal-earned');
  await expect(earned).toHaveCount(4);
  for (const cell of await earned.all()) await expect(cell).toBeInViewport({ ratio: 1 });
});

test('expiration places one legal card and waits for the next player to take the device', async ({ page }) => {
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 60_000);
  await page.goto('/');
  await page.locator('#setup-placement-seconds').fill('7');
  await page.locator('#setup-humans-4').check();
  await page.locator('#setup-seed').fill('1');
  await page.locator('#setup-start').click();
  const occupied = page.locator('.board-cell--occupied');
  const gate = page.locator('#privacy-gate-ack');
  await expect(occupied).toHaveCount(4);
  await page.clock.fastForward(6000);
  await expect(occupied).toHaveCount(4);
  await page.clock.fastForward(1100);
  await expect(gate).toBeVisible();

  await page.clock.fastForward(15000);
  await expect(gate).toBeVisible();
  await gate.click();
  await expect(occupied).toHaveCount(5);
  await expect(page.locator('.scoreboard-row[data-seat="P1"] .seat-timer')).toContainText('7s');
});

for (const unlimitedPhase of ['placement', 'prediction'] as const) {
  test('supports unlimited ' + unlimitedPhase + ' independently and saves the preference', async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    const placement = page.locator('#setup-placement-seconds');
    const prediction = page.locator('#setup-prediction-seconds');
    const unlimited = page.locator('#setup-' + unlimitedPhase + '-seconds-unlimited');
    const numeric = unlimitedPhase === 'placement' ? placement : prediction;
    await numeric.fill('9');
    await unlimited.check();
    await expect(numeric).toBeDisabled();
    await unlimited.uncheck();
    await expect(numeric).toHaveValue('9');
    await unlimited.check();
    await page.reload();
    await expect(unlimited).toBeChecked();
    await expect(numeric).toBeDisabled();
    await page.locator('#setup-humans-4').check();
    await page.locator('#setup-seed').fill('1');
    await page.locator('#setup-start').click();

    const timers = page.locator('.seat-timer');
    const gate = page.locator('#privacy-gate-ack');
    await expect(timers).toHaveCount(unlimitedPhase === 'placement' ? 0 : 4);
    if (unlimitedPhase === 'placement') {
      await page.reload();
      await page.locator('#resume-continue').click();
      if (await gate.isVisible()) await gate.click();
      await expect(page.locator('.hand-card').first()).toBeVisible();
      await page.clock.fastForward(30_000);
      await expect(timers).toHaveCount(0);
    }

    for (const [rank, col] of [['6',3], ['4',4]] as const) {
      if (await gate.isVisible()) await gate.click();
      await page.locator('.hand-card').filter({ hasText: '♣' }).filter({
        has: page.locator('.card-face__rank').filter({ hasText: new RegExp('^' + rank + '$') }),
      }).click();
      await page.locator('.board-cell[data-row="2"][data-col="' + col + '"]').click();
      if (rank === '4') await page.locator('.placement-button--rotate').click();
      await page.locator('.placement-button--confirm').click();
    }
    if (await gate.isVisible()) await gate.click();
    await expect(page.locator('.guess-input')).toBeVisible();
    const countdown = page.locator('.guess-heading [role=timer]');
    if (unlimitedPhase === 'prediction') {
      await page.clock.fastForward(30_000);
      await expect(timers).toHaveCount(0);
      await expect(countdown).toHaveCount(0);
    } else {
      await expect(countdown).toBeVisible();
    }
    await page.locator('.guess-input').fill('28');
    await expect(page.locator('#guess-submit')).toBeEnabled();
    await page.locator('#guess-submit').click();
    await expect(gate).toBeVisible();
  });
}

test('mobile reveal displays four scores and advances after ten seconds', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.install();
  await page.goto('/');
  await page.locator('#setup-humans-4').check();
  await page.locator('#setup-seed').fill('1');
  await page.locator('#setup-start').click();
  const gate = page.locator('#privacy-gate-ack');

  for (const [rank, col] of [['6', 3], ['4', 4]] as const) {
    if (await gate.isVisible()) await gate.click();
    await page.locator('.hand-card').filter({ hasText: '♣' }).filter({
      has: page.locator('.card-face__rank').filter({ hasText: new RegExp('^' + rank + '$') }),
    }).click();
    await page.locator('.board-cell[data-row="2"][data-col="' + col + '"]').click();
    if (rank === '4') await page.locator('.placement-button--rotate').click();
    await page.locator('.placement-button--confirm').click();
  }
  for (const value of ['28', '29', '30', '31']) {
    if (await gate.isVisible()) await gate.click();
    await page.locator('.guess-input').fill(value);
    await page.locator('#guess-submit').click();
  }

  const table = page.getByRole('table', { name: 'Scores by round' });
  const next = page.locator('#reveal-continue');
  await expect(table).toBeInViewport({ ratio: 1 });
  await expect(table.getByRole('columnheader')).toHaveCount(7);
  await expect(table.getByRole('columnheader').last()).toHaveText('Total');
  const rows = table.locator('tbody tr');
  await expect(rows).toHaveCount(4);
  for (const [i, points] of [10, 5, 4, 3].entries()) {
    await expect(rows.nth(i).locator('td')).toHaveText([String(points), '–', '–', '–', '–', String(points)]);
  }
  await expect(next).toHaveText(/Continue .*s/);
  await page.clock.fastForward(8000);
  await expect(next).toBeVisible();
  await page.clock.fastForward(2200);
  await expect(next).toHaveCount(0);
  await expect(gate).toBeVisible();
});

test('mobile setup accepts valid seconds and displays the countdown beside the score', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await selectLanguage(page, 'ko');
  const place = page.getByRole('textbox', { name: '배치 시간(초)', exact: true });
  await place.fill('0');
  await page.locator('#setup-start').click();
  await expect(place).toBeFocused();
  await expect(place).toHaveAttribute('aria-invalid', 'true');
  await place.fill('20');
  await page.locator('#setup-start').click();
  const row = page.locator('.scoreboard-row[data-seat="P0"]');
  const timer = row.locator('.seat-timer');
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator('.hand')).toBeInViewport({ ratio: 1 });
  await expect(timer).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(timer).toBeInViewport();
  await expect(timer).toContainText('배치');
  const bar = await timer.locator('progress').boundingBox();
  expect(bar!.width).toBeGreaterThan(20);
  const score = await row.locator('.scoreboard-score').boundingBox();
  expect(bar!.y).toBeGreaterThan(score!.y);
  expect(bar!.y - score!.y).toBeLessThan(45);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});
