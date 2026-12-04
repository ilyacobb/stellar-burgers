import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const orderHar = JSON.parse(readFileSync('tests/hars/order.har', 'utf-8'));
const orderBody = JSON.parse(orderHar.log.entries[0].response.content.text);
const ORDER_NUMBER = String(orderBody.order.number);

test.describe('добавление ингредиентов в конструктор', function () {
  test.beforeEach(async ({ page }) => {
    await page.routeFromHAR('tests/hars/ingredients.har', {
      url: '**/api/ingredients',
    });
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

    await expect(
      page.getByText('Филе Люминесцентного тетраодонтимформа', { exact: true })
    ).toBeVisible();
  });
});

test.describe('модальное окно ингредиента', function () {
  test.beforeEach(async ({ page }) => {
    await page.routeFromHAR('tests/hars/ingredients.har', {
      url: '**/api/ingredients',
    });
    await page.goto('/');
  });

  test('открывается и показывает данные выбранного ингредиента', async ({ page }) => {
    const card = page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    });
    await card.getByRole('link').click();

    const modal = page.locator('#modals');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Филе Люминесцентного тетраодонтимформа');
  });

  test('закрывается по клику на крестик', async ({ page }) => {
    const card = page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    });
    await card.getByRole('link').click();

    const modal = page.locator('#modals');
    await expect(modal).toBeVisible();

    await modal.getByRole('button').first().click();
    await expect(modal).toBeHidden();
  });

  test('закрывается по клику на оверлей', async ({ page }) => {
    const card = page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    });
    await card.getByRole('link').click();

    const modal = page.locator('#modals');
    await expect(modal).toBeVisible();

    await page.mouse.click(5, 5);
    await expect(modal).toBeHidden();
  });
});

test.describe('оформление заказа', function () {
  test.beforeEach(async ({ page }) => {
    await page.routeFromHAR('tests/hars/ingredients.har', {
      url: '**/api/ingredients',
    });
    await page.goto('/');
  });

  test('заказ оформляется, конструктор очищается', async ({ page }) => {
    await page.locator('li', { hasText: 'Краторная булка N-200i' })
      .getByRole('button', { name: 'Добавить' }).click();
    await page.locator('li', {
      hasText: 'Филе Люминесцентного тетраодонтимформа',
    }).getByRole('button', { name: 'Добавить' }).click();

    await page.routeFromHAR('tests/hars/order.har', {
      url: '**/api/orders',
    });

    await page.getByRole('button', { name: 'Оформить заказ' }).click();

    const modal = page.locator('#modals');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(ORDER_NUMBER);

    await modal.getByRole('button').first().click();
    await expect(modal).toBeHidden();

    await expect(
      page.getByText('Краторная булка N-200i (верх)', { exact: true })
    ).toHaveCount(0);
    await expect(
      page.getByText('Краторная булка N-200i (низ)', { exact: true })
    ).toHaveCount(0);
    await expect(
      page.getByText('Филе Люминесцентного тетраодонтимформа', { exact: true })
    ).toHaveCount(0);
  });
});