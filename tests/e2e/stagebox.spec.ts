import { expect, test, type Locator, type Page } from '@playwright/test';

async function startRoundWithCountdown(page: Page) {
  const btn = page.getByTestId('start-round-btn');
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(page.getByTestId('start-countdown')).toBeVisible({ timeout: 3_000 });
  await expect(page.getByTestId('active-round-overlay')).toBeVisible({ timeout: 8_000 });
}

async function waitForTelemetry(page: Page, expectedScene?: string) {
  await page.waitForFunction(
    (scene) => {
      const fn = (window as unknown as {
        __STAGEBOX_TELEMETRY__?: () => {
          renderer: '2d';
          scene: string;
          teamCount: number;
          activeParticles: number;
          dpr: number;
        };
      }).__STAGEBOX_TELEMETRY__;
      if (!fn) return false;
      const t = fn();
      return scene ? t.scene === scene : true;
    },
    expectedScene,
    { timeout: 10_000 }
  );
  // Wait a couple of animation frames so telemetry reflects the latest scene draw
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  return page.evaluate(() =>
    (window as unknown as {
      __STAGEBOX_TELEMETRY__?: () => {
        renderer: '2d';
        scene: string;
        teamCount: number;
        activeParticles: number;
        dpr: number;
      };
    }).__STAGEBOX_TELEMETRY__?.()
  );
}

function trackErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

async function clickDialogButton(dialog: Locator, name: RegExp | string) {
  const btn = dialog.getByRole('button', { name });
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
}

test.describe('STAGEBOX E2E Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(async () => {
      localStorage.clear();
      if (typeof indexedDB !== 'undefined' && indexedDB.databases) {
        const dbs = await indexedDB.databases();
        for (const db of dbs) {
          if (db.name) indexedDB.deleteDatabase(db.name);
        }
      }
    });
    await page.reload();
    await page.waitForLoadState('networkidle');
  });

  test('Boot, fonts, default teams, and Team Studio CRUD persistence', async ({ page }) => {
    const { consoleErrors, pageErrors } = trackErrors(page);

    // STAGEBOX Hub wordmark visible
    await expect(page.getByRole('heading', { name: /STAGEBOX/i })).toBeVisible();

    // Vietnamese font subsets loaded
    const fontInfo = await page.evaluate(async () => {
      await document.fonts.ready;
      const loaded = [...document.fonts]
        .filter((f) => f.status === 'loaded')
        .map((f) => f.family);
      return {
        totalLoaded: loaded.length,
        families: [...new Set(loaded)],
      };
    });
    expect(fontInfo.totalLoaded).toBeGreaterThan(0);

    // Default 2 teams visible
    await expect(page.getByRole('button', { name: /Edit team Rocket Crew/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Edit team Cobalt Ducks/i })).toBeVisible();
    await expect(page.getByText('2/8', { exact: true })).toBeVisible();

    // Open Team Studio, add team, rename it, close
    await page.getByRole('button', { name: /Edit Teams/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Team Studio')).toBeVisible();

    await clickDialogButton(dialog, /Add Team/i);
    await expect(dialog.getByText('Turn Order')).toBeVisible();

    const nameInput = dialog.getByLabel('Team Name');
    await nameInput.fill('Saigon Tigers');
    await clickDialogButton(dialog, /^Done$/);

    await expect(page.getByRole('button', { name: /Edit team Saigon Tigers/i })).toBeVisible();
    await expect(page.getByText('3/8', { exact: true })).toBeVisible();

    // Reload page -> persisted!
    await page.reload();
    await expect(page.getByRole('button', { name: /Edit team Saigon Tigers/i })).toBeVisible();
    await expect(page.getByText('3/8', { exact: true })).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Adding teams on Hub updates 2D stage teamCount even after returning from a match', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = trackErrors(page);

    const initialTelemetry = await waitForTelemetry(page, 'HUB');
    expect(initialTelemetry?.renderer).toBe('2d');
    expect(initialTelemetry?.teamCount).toBe(2);
    await expect(page.getByTestId('hub-mascot')).toHaveCount(2);

    // Quick Play -> Back to Hub so matchTeams is populated in useGameStore
    await page.getByRole('button', { name: /Quick Play/i }).click();
    await expect(page.getByTestId('privacy-curtain')).toBeVisible();
    await page.getByRole('button', { name: /Hub|Back/i }).click();
    await expect(page.getByRole('heading', { name: /STAGEBOX/i })).toBeVisible();

    // Add 2 more teams directly from the Hub strip -> mascot parade must jump from 2 to 4
    await page.getByRole('button', { name: 'Add another team' }).click();
    await page.getByRole('button', { name: 'Add another team' }).click();
    await expect(page.getByText('4/8', { exact: true })).toBeVisible();

    const updatedTelemetry = await waitForTelemetry(page, 'HUB');
    expect(updatedTelemetry?.renderer).toBe('2d');
    expect(updatedTelemetry?.teamCount).toBe(4);
    await expect(page.getByTestId('hub-mascot')).toHaveCount(4);

    // Tapping a mascot triggers cheer boing & spark FX with zero errors
    await page.getByTestId('hub-mascot').first().click();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Privacy Curtain tap-to-start runs 3-2-1 countdown without leaking word and supports cancel', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = trackErrors(page);

    await page.getByRole('button', { name: /Quick Play/i }).click();
    await expect(page.getByTestId('privacy-curtain')).toBeVisible();
    await expect(page.getByTestId('start-round-btn')).toBeVisible();
    await expect(page.getByTestId('secret-word-text')).toHaveCount(0);

    // Start countdown -> shows 3 without revealing secret word -> Cancel aborts cleanly
    await page.getByTestId('start-round-btn').click();
    const countdownEl = page.getByTestId('start-countdown');
    await expect(countdownEl).toContainText('3');
    await expect(page.getByTestId('secret-word-text')).toHaveCount(0);

    await page.getByTestId('cancel-countdown-btn').click();
    await expect(page.getByTestId('start-round-btn')).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(page.getByTestId('active-round-overlay')).toHaveCount(0);
    await expect(page.getByTestId('secret-word-text')).toHaveCount(0);

    // Start again -> 3 -> 2 -> 1 -> reveals active round & secret word
    await page.getByTestId('start-round-btn').click();
    await expect(countdownEl).toContainText('3');
    await expect(page.getByTestId('secret-word-text')).toHaveCount(0);
    await expect(countdownEl).toContainText('2', { timeout: 2_500 });
    await expect(page.getByTestId('secret-word-text')).toHaveCount(0);
    await expect(countdownEl).toContainText('1', { timeout: 2_500 });
    await expect(page.getByTestId('secret-word-text')).toHaveCount(0);

    await expect(page.getByTestId('active-round-overlay')).toBeVisible({ timeout: 4_000 });
    await expect(page.getByTestId('secret-word-text')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Escalating fire streak grows bigger and brighter across streak tiers on 2D stage', async ({
    page,
  }, testInfo) => {
    const { consoleErrors, pageErrors } = trackErrors(page);

    await page.getByRole('button', { name: /Quick Play/i }).click();
    await startRoundWithCountdown(page);

    const correctBtn = page.getByTestId('correct-btn');
    const badge = page.getByTestId('fire-streak-badge');

    // Streak 1 -> fire badge not shown yet (wait > ACTION_DEBOUNCE_MS = 320ms between clicks)
    await correctBtn.click();
    await page.waitForTimeout(380);
    await expect(badge).toHaveCount(0);

    // Streak 2 -> Tier 1
    await correctBtn.click();
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAttribute('data-streak', '2');
    await expect(badge).toHaveAttribute('data-streak-tier', '1');
    const scale2 = Number(await badge.getAttribute('data-streak-scale'));
    const box2 = await badge.boundingBox();
    expect(box2).not.toBeNull();
    await page.waitForTimeout(380);

    // Streak 3 -> Tier 2 (HOT!)
    await correctBtn.click();
    await expect(badge).toHaveAttribute('data-streak', '3');
    await expect(badge).toHaveAttribute('data-streak-tier', '2');
    await expect(badge).toContainText('HOT!');
    const scale3 = Number(await badge.getAttribute('data-streak-scale'));
    expect(scale3).toBeGreaterThan(scale2);
    await page.waitForTimeout(380);

    // Streak 5 -> Tier 3 (ON FIRE!)
    await correctBtn.click();
    await page.waitForTimeout(380);
    await correctBtn.click();
    await expect(badge).toHaveAttribute('data-streak', '5');
    await expect(badge).toHaveAttribute('data-streak-tier', '3');
    await expect(badge).toContainText('ON FIRE!');
    const scale5 = Number(await badge.getAttribute('data-streak-scale'));
    expect(scale5).toBeGreaterThan(scale3);
    await page.waitForTimeout(380);

    // Streak 7 -> Tier 4 (INFERNO!)
    await correctBtn.click();
    await page.waitForTimeout(380);
    await correctBtn.click();
    await expect(badge).toHaveAttribute('data-streak', '7');
    await expect(badge).toHaveAttribute('data-streak-tier', '4');
    await expect(badge).toContainText('INFERNO!');
    const scale7 = Number(await badge.getAttribute('data-streak-scale'));
    expect(scale7).toBeGreaterThan(scale5);

    await page.waitForTimeout(320);
    const box7 = await badge.boundingBox();
    expect(box7).not.toBeNull();
    expect(box7!.width).toBeGreaterThan(box2!.width);
    expect(box7!.height).toBeGreaterThan(box2!.height);

    // Verify 2D stage telemetry remains intact even at streak 7
    const roundTelemetry = await waitForTelemetry(page, 'ROUND');
    expect(roundTelemetry?.renderer).toBe('2d');
    expect(roundTelemetry?.scene).toBe('ROUND');
    if (testInfo.project.name === 'mobile-portrait') {
      console.log('STREAK7_MOBILE_TELEMETRY=' + JSON.stringify(roundTelemetry));
    }

    // Passing resets the fire streak immediately
    await page.waitForTimeout(380);
    await page.getByTestId('pass-btn').click();
    await expect(badge).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Default Quick Play shows single words only and allows 5+ unlimited passes', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = trackErrors(page);

    await page.getByRole('button', { name: /Quick Play/i }).click();
    await startRoundWithCountdown(page);

    const wordEl = page.getByTestId('secret-word-text');
    await expect(wordEl).toBeVisible();

    const passBtn = page.getByTestId('pass-btn');
    await expect(passBtn).not.toContainText(/left/i);
    await expect(passBtn).toHaveAttribute('aria-disabled', 'false');

    for (let i = 0; i < 5; i += 1) {
      const text = (await wordEl.textContent())?.trim() ?? '';
      expect(text, `Card word #${i + 1} must be one single word`).toMatch(/^[A-Za-z]+$/);
      await passBtn.click();
      await page.waitForTimeout(380);
    }

    await expect(passBtn).toHaveAttribute('aria-disabled', 'false');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Word Pack Manager: bulk EN | VI paste, lang="vi" preview, save & reload persistence', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = trackErrors(page);

    await page.getByRole('button', { name: 'Open Word Studio' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Word Studio')).toBeVisible();

    await clickDialogButton(dialog, /New Pack/i);

    await dialog.getByLabel('Pack Name').fill('Saigon Nights');
    await dialog
      .getByLabel(/Words \(one per line\)/i)
      .fill('Coffee | Cà phê sữa đá\nScooter | Xe tay ga\nNight Market | Chợ đêm');

    // Verify parsed preview shows Vietnamese text with lang="vi"
    const viItems = dialog.locator('[lang="vi"]');
    await expect(viItems.filter({ hasText: 'Cà phê sữa đá' })).toBeVisible();
    await expect(viItems.filter({ hasText: 'Xe tay ga' })).toBeVisible();
    await expect(viItems.filter({ hasText: 'Chợ đêm' })).toBeVisible();
    await expect(dialog.getByText('3 parsed words')).toBeVisible();

    await clickDialogButton(dialog, /Save Pack/i);
    await expect(dialog.getByText('Saigon Nights')).toBeVisible();

    await clickDialogButton(dialog, /^Done$/);

    // Reload and reopen Word Studio -> verify persisted in IndexedDB
    await page.reload();
    await page.getByRole('button', { name: 'Open Word Studio' }).click();
    const reloadedDialog = page.getByRole('dialog');
    await expect(reloadedDialog.getByText('Saigon Nights')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Full Silent Charades match: Curtain privacy, Reveal, VI toggle, Correct/Pass/Undo, Pause/Resume, Buzzer Void override, Podium & History', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Full timer-expiry match runs on desktop');
    const { consoleErrors, pageErrors } = trackErrors(page);

    // Customize to 15s, 1 round per team so match completes quickly with real timer expiry
    await page.getByRole('button', { name: /Customize Rules/i }).click();
    const setupDialog = page.getByRole('dialog');
    await setupDialog.getByLabel(/Custom \(15–300s\)/i).fill('15');
    await setupDialog.getByRole('spinbutton', { name: 'Rounds per Team' }).fill('1');
    await clickDialogButton(setupDialog, /Start Match/i);

    // Privacy Curtain visible, secret word NOT leaked
    await expect(page.getByTestId('privacy-curtain')).toBeVisible();
    await expect(page.getByTestId('secret-word-text')).toHaveCount(0);

    // Hold reveal ~560ms -> Active Round
    await startRoundWithCountdown(page);

    const wordEl = page.getByTestId('secret-word-text');
    await expect(wordEl).toBeVisible();
    const firstWord = (await wordEl.textContent())?.trim() ?? '';
    expect(firstWord.length).toBeGreaterThan(0);

    // Vietnamese subtitle visible with lang="vi"
    const viEl = page.getByTestId('secret-word-vi');
    await expect(viEl).toBeVisible();
    await expect(viEl).toHaveAttribute('lang', 'vi');

    // Toggle Vietnamese meaning off and back on
    await page.getByRole('button', { name: /Hide Vietnamese meanings/i }).click();
    await expect(viEl).toHaveCount(0);
    await page.getByRole('button', { name: /Show Vietnamese meanings/i }).click();
    await expect(viEl).toBeVisible();

    // Score Correct -> score increases & word advances
    await page.getByTestId('correct-btn').click();
    await page.waitForTimeout(380);
    await expect(page.getByLabel(/Round points 1/i)).toBeVisible();

    // Score Pass -> word advances
    await page.getByTestId('pass-btn').click();
    await page.waitForTimeout(380);

    // Undo Pass via Undo toast
    const undoBtn = page.getByRole('button', { name: /Undo passed/i });
    await expect(undoBtn).toBeVisible();
    await undoBtn.click();
    await expect(page.getByTestId('secret-word-text')).toBeVisible();

    // Pause & Resume via 'P' keyboard shortcut on desktop
    await page.keyboard.press('p');
    await expect(page.getByRole('dialog').getByText('Round Paused')).toBeVisible();
    await page.keyboard.press('p');
    await expect(page.getByTestId('active-round-overlay')).toBeVisible();

    // Wait for real 15s timer to expire -> ROUND_RECAP with Voided (Buzzer)
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    const auditList = page.getByTestId('word-audit-list');
    const buzzerBtn = auditList.getByRole('button', { name: /Voided \(Buzzer\)/i });
    await expect(buzzerBtn).toBeVisible();

    // Capture current total score text then tap Voided (Buzzer) to flip to Correct!
    await expect(page.getByRole('heading', { name: /\+1 Point!/i })).toBeVisible();
    await buzzerBtn.click();
    // Flips to Correct -> score recalculates live from +1 to +2 (or more if streak bonus!)
    await expect(page.getByRole('heading', { name: /\+([2-9]|\d{2,}) Points!/i })).toBeVisible();

    // Continue to Team 2's curtain & turn
    await page.getByTestId('recap-continue-btn').click();
    await expect(page.getByTestId('privacy-curtain')).toBeVisible();
    await startRoundWithCountdown(page);

    // Team 2 scores 0 and lets timer expire
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    await page.getByTestId('recap-continue-btn').click();

    // Podium Finale -> skip reveal -> winner banner, rematch & back to hub
    await expect(page.getByTestId('podium-overlay')).toBeVisible();
    const skipBtn = page.getByRole('button', { name: /Skip reveal/i });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }
    await expect(page.getByTestId('winner-banner')).toBeVisible({ timeout: 8_000 });
    await expect(page.getByTestId('winner-banner')).toContainText('Rocket Crew');
    await expect(page.getByTestId('rematch-btn')).toBeVisible();
    await expect(page.getByTestId('back-to-hub-btn')).toBeVisible();

    // Go back to hub and verify saved record appears in History modal
    await page.getByTestId('back-to-hub-btn').click();
    await expect(page.getByRole('heading', { name: /STAGEBOX/i })).toBeVisible();
    await page.getByRole('button', { name: 'Open Match History' }).click();
    const historyDialog = page.getByRole('dialog');
    await expect(historyDialog.getByText('Match History')).toBeVisible();
    await expect(historyDialog.getByText('Champion:')).toBeVisible();
    await expect(historyDialog.getByText('Rocket Crew').first()).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Full Alphabetical One-Word Clues: pass limit = 1, "No passes left", independent per-team A→Z tracking', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Multi-turn Alpha match runs on desktop');
    const { consoleErrors, pageErrors } = trackErrors(page);

    // Open Setup, pick Alpha One-Word, 15s, 2 rounds per team, pass limit = 1, range A–D
    await page.getByRole('button', { name: /Customize Rules/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: /Alpha One-Word/i }).click();
    await dialog.getByLabel(/Custom \(15–300s\)/i).fill('15');
    await dialog.getByRole('spinbutton', { name: 'Rounds per Team' }).fill('2');
    await dialog.getByRole('button', { name: /^Limited$/i }).click();
    await dialog.getByLabel(/Pass limit per round/i).fill('1');
    await dialog.getByLabel('Start Letter').selectOption('A');
    await dialog.getByLabel('End Letter').selectOption('D');
    await clickDialogButton(dialog, /Start Match/i);

    // Turn 1: Rocket Crew starts at A
    await expect(page.getByTestId('privacy-curtain')).toContainText('Starting at Letter A');
    await startRoundWithCountdown(page);

    await expect(page.getByTestId('secret-word-card').getByLabel('Letter A')).toBeVisible();
    await expect(page.getByTestId('secret-word-vi')).toHaveAttribute('lang', 'vi');

    // Pass once -> consumes the 1 pass, pass button becomes aria-disabled="true"
    const passBtn = page.getByTestId('pass-btn');
    await passBtn.click();
    await page.waitForTimeout(380);
    await expect(passBtn).toHaveAttribute('aria-disabled', 'true');

    // Click Pass a second time (force: true because aria-disabled="true" lets users tap for shake/toast feedback)
    await passBtn.click({ force: true });
    await expect(page.getByText('No passes left').first()).toBeVisible();

    // Score 1 correct on Rocket Crew so its pointer advances from A -> B (or B -> C if advanceOnPass)
    const letterBeforeCorrect = (await page.getByTestId('secret-word-card').locator('[aria-label^="Letter "]').textContent())?.trim();
    await page.getByTestId('correct-btn').click();
    await page.waitForTimeout(380);
    const rocketNextLetter = (await page.getByTestId('secret-word-card').locator('[aria-label^="Letter "]').textContent())?.trim();
    expect(rocketNextLetter).not.toBe(letterBeforeCorrect);

    // Let Team 1 finish
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    await page.getByTestId('recap-continue-btn').click();

    // Turn 2 (Round 1): Cobalt Ducks MUST still independently start at Letter A!
    await expect(page.getByTestId('privacy-curtain')).toContainText('Cobalt Ducks');
    await expect(page.getByTestId('privacy-curtain')).toContainText('Starting at Letter A');
    await startRoundWithCountdown(page);
    await expect(page.getByTestId('secret-word-card').getByLabel('Letter A')).toBeVisible();

    // Finish Cobalt Ducks turn (0 correct -> stays on A)
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    await page.getByTestId('recap-continue-btn').click();

    // Round 2 Turn 1: Rocket Crew remembers its own pointer (NOT A)!
    await expect(page.getByTestId('privacy-curtain')).toContainText('Rocket Crew');
    await expect(page.getByTestId('privacy-curtain')).toContainText(`Starting at Letter ${rocketNextLetter}`);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Mid-match refresh recovery restores unfinished match cleanly', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-landscape', 'Verified on desktop & mobile-portrait');
    const { consoleErrors, pageErrors } = trackErrors(page);

    await page.getByRole('button', { name: /Quick Play/i }).click();
    await expect(page.getByTestId('privacy-curtain')).toBeVisible();

    // Reveal to start active round (snapshot saved on turn transitions)
    await startRoundWithCountdown(page);
    await expect(page.getByTestId('active-round-overlay')).toBeVisible();

    // Score 1 word, then pause & reload
    await page.getByTestId('correct-btn').click();
    await page.waitForTimeout(380);
    await page.getByTestId('pause-btn').click();
    await expect(page.getByRole('dialog').getByText('Round Paused')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: /Resume Match/i })).toBeVisible();
    await page.getByRole('button', { name: /Resume Match/i }).click();

    // Restores back into the match cleanly (Curtain or Active/Paused)
    await expect(
      page.getByTestId('privacy-curtain').or(page.getByTestId('active-round-overlay'))
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('1st-place Tie resolution: Crown Co-Champions', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Tie resolution runs on desktop');
    const { consoleErrors, pageErrors } = trackErrors(page);

    await page.getByRole('button', { name: /Customize Rules/i }).click();
    const setupDialog = page.getByRole('dialog');
    await setupDialog.getByLabel(/Custom \(15–300s\)/i).fill('15');
    await setupDialog.getByRole('spinbutton', { name: 'Rounds per Team' }).fill('1');
    await clickDialogButton(setupDialog, /Start Match/i);

    // Team 1 scores 0 -> wait for recap
    await startRoundWithCountdown(page);
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    await page.getByTestId('recap-continue-btn').click();

    // Team 2 scores 0 -> tie 0-0 -> TieResolutionPrompt
    await startRoundWithCountdown(page);
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    await page.getByTestId('recap-continue-btn').click();

    await expect(page.getByTestId('tie-resolution-prompt')).toBeVisible();
    await expect(page.getByTestId('sudden-death-btn')).toBeVisible();
    await expect(page.getByTestId('co-champions-btn')).toBeVisible();

    await page.getByTestId('co-champions-btn').click();
    await expect(page.getByTestId('podium-overlay')).toBeVisible();
    // Verifies reveal advances automatically without clicking "Skip reveal"
    await expect(page.getByTestId('winner-banner')).toContainText('Co-Champions!', {
      timeout: 8_000,
    });
    await expect(page.getByTestId('match-stats-card')).toBeVisible();
    await expect(page.getByTestId('rematch-btn')).toBeVisible();
    await expect(page.getByTestId('back-to-hub-btn')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('1st-place Tie resolution: Sudden-Death (30s) launches tiebreaker turn', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Tie resolution runs on desktop');
    const { consoleErrors, pageErrors } = trackErrors(page);

    await page.getByRole('button', { name: /Customize Rules/i }).click();
    const setupDialog = page.getByRole('dialog');
    await setupDialog.getByLabel(/Custom \(15–300s\)/i).fill('15');
    await setupDialog.getByRole('spinbutton', { name: 'Rounds per Team' }).fill('1');
    await clickDialogButton(setupDialog, /Start Match/i);

    // Team 1 scores 0
    await startRoundWithCountdown(page);
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    await page.getByTestId('recap-continue-btn').click();

    // Team 2 scores 0
    await startRoundWithCountdown(page);
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    await page.getByTestId('recap-continue-btn').click();

    await expect(page.getByTestId('tie-resolution-prompt')).toBeVisible();
    await page.getByTestId('sudden-death-btn').click();

    // Enters Sudden-Death Tiebreaker curtain!
    await expect(page.getByTestId('privacy-curtain')).toContainText('Sudden-Death Tiebreaker');
    await startRoundWithCountdown(page);
    // Timer starts around 0:30
    await expect(page.getByTestId('round-timer')).toHaveText(/0:(30|29|28)/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Mobile landscape active round shows side thumb rails and secret card', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-landscape', 'Landscape-specific layout test');
    const { consoleErrors, pageErrors } = trackErrors(page);

    await page.getByRole('button', { name: /Quick Play/i }).click();
    await startRoundWithCountdown(page);

    await expect(page.getByTestId('pass-btn')).toBeVisible();
    await expect(page.getByTestId('correct-btn')).toBeVisible();
    await expect(page.getByTestId('secret-word-text')).toBeVisible();
    await expect(page.getByTestId('secret-word-vi')).toBeVisible();

    const passBox = await page.getByTestId('pass-btn').boundingBox();
    const cardBox = await page.getByTestId('secret-word-card').boundingBox();
    const correctBox = await page.getByTestId('correct-btn').boundingBox();
    expect(passBox).not.toBeNull();
    expect(cardBox).not.toBeNull();
    expect(correctBox).not.toBeNull();

    // Verify horizontal thumb rails flank the card without overlap
    expect(passBox!.x + passBox!.width).toBeLessThanOrEqual(cardBox!.x + 4);
    expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(correctBox!.x + 4);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('prefers-reduced-motion: reduce renders cleanly with zero errors', async ({ page }) => {
    const { consoleErrors, pageErrors } = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();

    await expect(page.getByRole('heading', { name: /STAGEBOX/i })).toBeVisible();
    await page.getByRole('button', { name: /Quick Play/i }).click();
    await startRoundWithCountdown(page);
    await expect(page.getByTestId('secret-word-text')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('2D Stage telemetry across Hub, Curtain, Round, Recap, and Podium on mobile-portrait', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-portrait', 'Mobile 2D stage check');
    const report: Record<string, unknown> = {};

    // 1. HUB
    const hub = await waitForTelemetry(page, 'HUB');
    report.HUB = hub;

    // Start short 15s round
    await page.getByRole('button', { name: /Customize Rules/i }).click();
    const setupDialog = page.getByRole('dialog');
    await setupDialog.getByLabel(/Custom \(15–300s\)/i).fill('15');
    await setupDialog.getByRole('spinbutton', { name: 'Rounds per Team' }).fill('1');
    await clickDialogButton(setupDialog, /Start Match/i);

    // 2. CURTAIN
    const curtain = await waitForTelemetry(page, 'CURTAIN');
    report.CURTAIN = curtain;

    // 3. ROUND
    await startRoundWithCountdown(page);
    const round = await waitForTelemetry(page, 'ROUND');
    report.ROUND = round;

    // 4. RECAP (wait for 15s timer expiry)
    await expect(page.getByTestId('round-recap')).toBeVisible({ timeout: 22_000 });
    const recap = await waitForTelemetry(page, 'RECAP');
    report.RECAP = recap;

    // Finish early to Podium
    await page.getByRole('button', { name: /Finish Early/i }).click();

    // 5. PODIUM
    await expect(page.getByTestId('podium-overlay')).toBeVisible();
    const skipBtn = page.getByRole('button', { name: /Skip reveal/i });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }
    await page.waitForTimeout(300);
    const podium = await waitForTelemetry(page, 'PODIUM');
    report.PODIUM = podium;

    console.log('MOBILE_TELEMETRY=' + JSON.stringify(report));

    for (const [scene, data] of Object.entries(report)) {
      const t = data as { renderer: string; scene: string; dpr: number } | undefined;
      expect(t, `Telemetry missing for ${scene}`).toBeDefined();
      expect(t!.renderer, `${scene} renderer`).toBe('2d');
      expect(t!.scene, `${scene} scene label`).toBe(scene);
    }
  });
});
