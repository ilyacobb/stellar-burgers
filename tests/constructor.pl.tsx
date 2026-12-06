import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const orderHar = JSON.parse(readFileSync('tests/hars/order.har', 'utf-8'));
const orderBody = JSON.parse(orderHar.log.entries[0].response.content.text);
const ORDER_NUMBER = String(orderBody.order.number);

const INGREDIENTS_HAR = 'tests/hars/ingredients.har';
const INGREDIENTS_URL = '**/api/ingredients';

test.describe('добавление ингредиентов в конструктор', function () {
  test.beforeEach(async ({ page }) => {
    await page.routeFromHAR(INGREDIENTS_HAR, { url: INGREDIENTS_URL });
    await page.goto('/');
  });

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
  test.beforeEach(async ({ page }) => {
    await page.routeFromHAR(INGREDIENTS_HAR, { url: INGREDIENTS_URL });
    await page.goto('/');
  });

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

    const calories = portal.locator('li', { hasText: 'Калории, ккал' });
    await expect(calories.locator('p').last()).toHaveText('643');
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
    await page.routeFromHAR(INGREDIENTS_HAR, {
      url: INGREDIENTS_URL,
      notFound: 'fallback',
    });
    await page.route('**/api/auth/user', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: { email: 'test@example.com', name: 'Test User' },
        }),
      });
    });
    await page.route('**/api/orders', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(orderBody),
      });
    });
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
    await expect(portal.getByText(ORDER_NUMBER, { exact: true })).toBeVisible();

    const constructorPanel = page.locator('section').filter({
      has: page.getByRole('button', { name: 'Оформить заказ' }),
    });
    await expect(
      constructorPanel.getByText('Выберите булки', { exact: true })
    ).toHaveCount(2);
    await expect(
      constructorPanel.getByText('Выберите начинку', { exact: true })
    ).toBeAttached();

    await portal.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await expect(page.locator('#modals > *')).toHaveCount(0);
  });
});