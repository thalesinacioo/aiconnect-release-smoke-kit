import { expect, test } from '@playwright/test';
import { installWallet } from './helpers/wallet';

test.describe('catalog', () => {
  test('page loads, catalog renders, chat element is defined, no page errors', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });

    await installWallet(page, 'answer');
    await page.goto('/');

    await expect(page).toHaveTitle(/Release Readiness/);
    await expect(
      page.getByRole('heading', { name: 'Release Readiness', level: 1 }),
    ).toBeVisible();

    const cards = page.locator('#catalog .card');
    await expect(cards).toHaveCount(14);
    await expect(page.locator('#catalog-count')).toHaveText('14 checks');

    // The real AI Connect element must load and upgrade.
    await page.waitForFunction(
      () => Boolean(customElements.get('aiconnect-chat')),
    );
    await expect(page.locator('aiconnect-chat textarea')).toBeVisible();

    expect(pageErrors).toEqual([]);
    // A site-key console warning is documented and acceptable if the key
    // is ever cleared for local work. Anything else is a real error.
    const unexpected = consoleErrors.filter(
      (text) => !/site key/i.test(text),
    );
    expect(unexpected).toEqual([]);
  });

  test('area filter narrows the catalog and reports the count', async ({ page }) => {
    await installWallet(page, 'answer');
    await page.goto('/');

    await page.getByRole('button', { name: 'Mobile', exact: true }).click();

    const cards = page.locator('#catalog .card');
    await expect(cards).toHaveCount(2);
    await expect(page.locator('#catalog-count')).toHaveText('2 checks');
    for (const card of await cards.all()) {
      await expect(card).toHaveAttribute('data-area', 'mobile');
    }
    await expect(
      page.getByRole('heading', { name: 'Small viewport layout pass' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'All areas' }).click();
    await expect(cards).toHaveCount(14);
  });
});
