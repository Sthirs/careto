// The Dishes search: narrows every section by name, and offers to create the
// typed dish when nothing matches.
import { test, expect } from '../fixtures/auth';
import { addDishToListViaApi, createDishViaApi } from '../fixtures/dishes';
import { createShoppingListViaApi, registerNamedUser } from '../fixtures/lists';
import { DishesPage, DishFormPage } from '../pages';

test('search: narrows the sections, clears, and creates a dish that is missing', async ({ pageForUser }) => {
  const owner = await registerNamedUser('Search');
  const list = await createShoppingListViaApi(owner, [], 'e2e-dish-search');
  const pasta = await createDishViaApi(owner, list.id, { name: 'Pasta al pomodoro', ingredients: [{ catalogItemKey: 'pasta' }] });
  await addDishToListViaApi(owner, list.id, pasta.id);
  await createDishViaApi(owner, list.id, { name: 'Pollo al limone', ingredients: [{ catalogItemKey: 'pasta' }] });
  await createDishViaApi(owner, list.id, { name: 'Minestrone', ingredients: [{ catalogItemKey: 'pasta' }] });
  const page = await pageForUser(owner.email, owner.password);
  const dishesPage = new DishesPage(page);
  const form = new DishFormPage(page);

  await dishesPage.goto(list.id);
  await expect.poll(() => dishesPage.names(dishesPage.suggestedSection())).toEqual(['Minestrone', 'Pollo al limone']);

  // Case-insensitive; a section with no match hides.
  await dishesPage.search('POLLO');
  await expect(dishesPage.searchStatus()).toHaveText('1 dish found');
  await expect(dishesPage.inListSection()).toHaveCount(0);
  await expect.poll(() => dishesPage.names(dishesPage.suggestedSection())).toEqual(['Pollo al limone']);

  await dishesPage.search('p');
  await expect(dishesPage.searchStatus()).toHaveText('2 dishes found');
  await expect.poll(() => dishesPage.names(dishesPage.inListSection())).toEqual(['Pasta al pomodoro']);

  await dishesPage.clearSearch();
  await expect(dishesPage.searchField()).toHaveValue('');
  await expect(dishesPage.searchStatus()).toHaveCount(0);
  await expect.poll(() => dishesPage.names(dishesPage.suggestedSection())).toEqual(['Minestrone', 'Pollo al limone']);

  // Nothing matches: the typed name starts a new dish.
  await dishesPage.search('Risotto');
  await expect(page.getByText('No dishes match “Risotto”')).toBeVisible();
  await page.getByRole('link', { name: 'Create “Risotto”' }).click();
  await page.waitForURL(/\/dishes\/new\?name=Risotto$/);
  await expect(form.nameField()).toHaveValue('Risotto');
});
