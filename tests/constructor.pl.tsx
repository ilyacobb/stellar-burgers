import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const orderHar = JSON.parse(readFileSync('tests/hars/order.har', 'utf-8'));
const orderBody = JSON.parse(orderHar.log.entries[0].response.content.text);
const ORDER_NUMBER = String(orderBody.order.number);

const INGREDIENTS_HAR = 'tests/hars/ingredients.har';
const INGREDIENTS_URL = '**/api/ingredients';

test.beforeEach(async ({ page }) => {
  await page.routeFromHAR(INGREDIENTS_HAR, { url: INGREDIENTS_URL });
  await page.goto('/');
});

test.describe('добавление ингредиентов в конструктор', function () {
  test('булка добавляется в конструктор', async ({ page }) => {
    const bunCard = page.locator('li', { hasText: 'Краторная булка N-200i' });
    await bunCard.getByRole('button', { name: 'Добавить' }).click();

    await expect(
      page.getByText('Краторная булка N-200i (верх)', { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText('Краторная булка N-200i (низ)', { exact: true })
    ).toBeVisible();
  });

  test('добавление начинки в конструктор', async ({ page }) => {
    const mainCard = page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    });
    await mainCard.getByRole('button', { name: 'Добавить' }).click();

    const constructorPanel = page.locator('section').filter({
      has: page.getByRole('button', { name: 'Оформить заказ' }),
    });

    await expect(
      constructorPanel.getByText('Филе Люминесцентного тетраодонтимформа', {
        exact: true,
      })
    ).toBeVisible();
  });
});

test.describe('модальное окно ингредиента', function () {
  test('открывается и показывает данные выбранного ингредиента', async ({ page }) => {
    const card = page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    });
    await card.getByRole('link').click();

    const portal = page.locator('#modals');
    const ingredientName = 'Филе Люминесцентного тетраодонтимформа';

    await expect(
      portal.getByRole('heading', { name: ingredientName, exact: true })
    ).toBeVisible();
    await expect(
      portal.locator('li', { hasText: 'Калории, ккал' })
    ).toContainText('99');
  });

  test('закрывается по клику на крестик', async ({ page }) => {
    const card = page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    });
    await card.getByRole('link').click();

    const portal = page.locator('#modals');
    const ingredientName = 'Филе Люминесцентного тетраодонтимформа';

    await expect(
      portal.getByRole('heading', { name: ingredientName, exact: true })
    ).toBeVisible();

    await portal.getByRole('button', { name: 'Закрыть', exact: true }).click();

    await expect(page.locator('#modals > *')).toHaveCount(0);
  });

  test('закрывается по клику на оверлей', async ({ page }) => {
    const card = page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    });
    await card.getByRole('link').click();

    const portal = page.locator('#modals');
    const ingredientName = 'Филе Люминесцентного тетраодонтимформа';

    await expect(
      portal.getByRole('heading', { name: ingredientName, exact: true })
    ).toBeVisible();

    await page.getByTestId('modal-overlay').click({ position: { x: 10, y: 10 } });

    await expect(page.locator('#modals > *')).toHaveCount(0);
  });
});

test.describe('оформление заказа', function () {
  test.beforeEach(async ({ page, context }) => {
    await context.addCookies([
      { name: 'accessToken', value: 'test-access-token', url: 'http://localhost:4000' },
    ]);
    await page.addInitScript(() => {
      localStorage.setItem('refreshToken', 'test-refresh-token');
    });
    await page.routeFromHAR('tests/hars/user.har', { url: /\/api\/auth\/user$/ });
    await page.routeFromHAR('tests/hars/order.har', { url: '**/api/orders' });
    await page.goto('/');
  });

  test('заказ оформляется, конструктор очищается', async ({ page }) => {
    await page.locator('li', { hasText: 'Краторная булка N-200i' })
      .getByRole('button', { name: 'Добавить' }).click();
    await page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    }).getByRole('button', { name: 'Добавить' }).click();

    await page.getByRole('button', { name: 'Оформить заказ' }).click();

    const portal = page.locator('#modals');
    await expect(
      portal.getByTestId('order-number')
    ).toHaveText(ORDER_NUMBER);

    await portal.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await expect(page.locator('#modals > *')).toHaveCount(0);

    const constructorPanel = page.locator('section').filter({
      has: page.getByRole('button', { name: 'Оформить заказ' }),
    });

    await expect(
      constructorPanel.getByText('Краторная булка N-200i (верх)', { exact: true })
    ).toHaveCount(0);
    await expect(
      constructorPanel.getByText('Краторная булка N-200i (низ)', { exact: true })
    ).toHaveCount(0);
    await expect(
      constructorPanel.getByText('Выберите начинку', { exact: true })
    ).toBeVisible();
  });
});