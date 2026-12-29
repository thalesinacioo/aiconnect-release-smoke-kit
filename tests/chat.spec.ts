import { expect, test } from '@playwright/test';
import { installWallet } from './helpers/wallet';

const QUESTION = 'What should I test before a mobile release?';

test.describe('chat', () => {
  test('sending a question streams an answer built from the catalog tool', async ({
    page,
  }) => {
    await installWallet(page, 'answer');
    await page.goto('/');

    const box = page.locator('aiconnect-chat textarea');
    await box.fill(QUESTION);
    await page.getByRole('button', { name: 'Send' }).click();

    // The stand-in wallet asks for the tool, the page runs the real local
    // search, and the answer names checks that exist in the catalog.
    const chat = page.locator('aiconnect-chat');
    await expect(
      chat.getByText(/For a mobile release, run these checks first:/),
    ).toBeVisible();
    await expect(chat.getByText(/Small viewport layout pass/)).toBeVisible();
    await expect(
      chat.getByText(/Slow network and offline behavior/),
    ).toBeVisible();

    // Answer finished: Send is back and the box is ready for a follow-up.
    await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
    await expect(box).toBeEditable();
  });

  test('Stop interrupts an answer that is still streaming', async ({ page }) => {
    await installWallet(page, 'hold');
    await page.goto('/');

    const box = page.locator('aiconnect-chat textarea');
    await box.fill(QUESTION);
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(
      page.getByText(/Working through the mobile checks/),
    ).toBeVisible();

    const stop = page.getByRole('button', { name: 'Stop' });
    await expect(stop).toBeVisible();
    await stop.click();

    // The stream is cut: Stop goes away and the box accepts a new question.
    await expect(stop).toBeHidden();
    await expect(box).toBeEditable();
    await box.fill('And for failures?');
    await expect(box).toHaveValue('And for failures?');
  });

  test('a wallet failure shows a readable message, not the raw error', async ({
    page,
  }) => {
    await installWallet(page, 'failure');
    await page.goto('/');

    const box = page.locator('aiconnect-chat textarea');
    await box.fill(QUESTION);
    await page.getByRole('button', { name: 'Send' }).click();

    // wallet_locked must reach the visitor as words they can act on.
    await expect(page.getByText(/unlock/i).first()).toBeVisible();
    await expect(page.getByText(/RAW_WALLET_DEBUG_TEXT/)).toHaveCount(0);
    await expect(page.getByText(/wallet_locked/)).toHaveCount(0);
  });

  test('Enter sends the question and focus stays usable after the answer', async ({
    page,
  }) => {
    await installWallet(page, 'answer');
    await page.goto('/');

    const box = page.locator('aiconnect-chat textarea');
    await box.click();
    await box.fill(QUESTION);
    await box.press('Enter');

    await expect(
      page
        .locator('aiconnect-chat')
        .getByText(/For a mobile release, run these checks first:/),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();

    // Typing right after the answer must land in the question box,
    // not vanish because focus fell back to the page body.
    await page.keyboard.type('Thanks, and for i18n?');
    await expect(box).toHaveValue(/Thanks, and for i18n\?/);
  });

  test('mobile viewport: no horizontal overflow and the chat still works', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 760 });
    await installWallet(page, 'answer');
    await page.goto('/');

    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth - root.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);

    const box = page.locator('aiconnect-chat textarea');
    await box.scrollIntoViewIfNeeded();
    await box.fill(QUESTION);
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(
      page
        .locator('aiconnect-chat')
        .getByText(/For a mobile release, run these checks first:/),
    ).toBeVisible();
  });
});
