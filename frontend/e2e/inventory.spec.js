import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const capture = process.env.CAPTURE_SCREENSHOTS === '1';

async function login(page, email = ADMIN_EMAIL, password = ADMIN_PASSWORD) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
}

const dialog = (page) => page.getByRole('dialog');
const shot = (page, filename) => capture && page.screenshot({ path: fileURLToPath(new URL('../../docs/screenshots/' + filename, import.meta.url)), animations: 'disabled' });

test('dashboard, navigation and screenshots at representative viewport widths', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entre no GestorIQ' })).toBeVisible();
  await shot(page, 'login.png');
  await login(page);
  await expect(page.getByText('Produtos ativos', { exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Gráfico de entradas e saídas por dia' })).toBeVisible();
  await shot(page, 'dashboard.png');
  await page.getByRole('button', { name: 'Recolher menu' }).click();
  await expect(page.getByRole('button', { name: 'Expandir menu' })).toBeVisible();
  await page.getByRole('button', { name: 'Expandir menu' }).click();

  for (const width of [375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `Document width at ${width}px`).toBeLessThanOrEqual(width);
    if (width === 390) {
      await expect(page.getByText('Produtos ativos', { exact: true })).toBeVisible();
      await expect(page.getByRole('group', { name: 'Gráfico de entradas e saídas por dia' })).toBeVisible();
      await shot(page, 'dashboard-mobile.png');
    }
    if (width <= 768) {
      await page.getByRole('button', { name: 'Abrir menu' }).click();
      await page.getByRole('navigation').getByRole('link', { name: 'Produtos', exact: true }).click();
    } else {
      await page.getByRole('navigation').getByRole('link', { name: 'Produtos', exact: true }).click();
    }
    await expect(page.getByRole('heading', { name: 'Produtos' })).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `Document width at ${width}px`).toBeLessThanOrEqual(width);
    if (width === 1440) {
      await shot(page, 'products.png');
      await page.getByRole('button', { name: 'Novo produto' }).click();
      await expect(dialog(page).getByLabel('Nome do produto')).toBeVisible();
      await shot(page, 'product-form.png');
      await page.keyboard.press('Escape');
      await expect(dialog(page)).toBeHidden();
    }
    if (width <= 768) await page.getByRole('button', { name: 'Abrir menu' }).click();
    await page.getByRole('navigation').getByRole('link', { name: 'Visão geral' }).click();
  }
  expect(errors).toEqual([]);
});

test('create a category, supplier and product, then move and verify persisted stock', async ({ page }) => {
  await login(page);
  const tag = randomUUID().slice(0, 8);
  const category = 'Categoria QA ' + tag;
  const supplier = 'Fornecedor QA ' + tag;
  const product = 'Produto QA ' + tag;
  const sku = 'E2E-' + tag;
  const navigation = page.getByRole('navigation');
  await navigation.getByRole('link', { name: 'Categorias' }).click();
  await page.getByRole('button', { name: 'Nova categoria' }).click();
  await dialog(page).getByLabel('Nome', { exact: true }).fill(category);
  await dialog(page).getByLabel('Descrição').fill('Categoria de teste isolada');
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog(page)).toBeHidden();

  await navigation.getByRole('link', { name: 'Fornecedores' }).click();
  await page.getByRole('button', { name: 'Novo fornecedor' }).click();
  await dialog(page).getByLabel('Nome', { exact: true }).fill(supplier);
  await dialog(page).getByLabel('CNPJ').fill(tag);
  await dialog(page).getByLabel('Email').fill('supplier@example.test');
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog(page)).toBeHidden();

  await navigation.getByRole('link', { name: 'Produtos' }).click();
  await page.getByRole('button', { name: 'Novo produto' }).click();
  await dialog(page).getByLabel('Nome do produto').fill(product);
  await dialog(page).getByLabel('SKU', { exact: true }).fill(sku);
  await dialog(page).getByLabel('Categoria', { exact: true }).selectOption({ label: category });
  await dialog(page).getByLabel('Preço de venda (R$)').fill('95.00');
  await dialog(page).getByLabel('Custo unitário (R$)').fill('30.00');
  await dialog(page).getByLabel('Estoque mínimo').fill('4');
  await dialog(page).getByRole('checkbox', { name: supplier, exact: true }).check();
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog(page)).toBeHidden();

  await page.getByRole('searchbox', { name: 'Buscar produtos', exact: true }).fill(sku);
  await page.getByLabel('Categoria', { exact: true }).selectOption({ label: category });
  await page.getByLabel('Fornecedor', { exact: true }).selectOption({ label: supplier });
  await expect(page.getByRole('row', { name: new RegExp(product) })).toBeVisible();
  await page.getByRole('button', { name: 'Editar ' + product }).click();
  await dialog(page).getByLabel('Descrição').fill('Atualizado no teste ponta a ponta');
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog(page)).toBeHidden();

  await navigation.getByRole('link', { name: 'Movimentações' }).click();
  for (const [type, units, reason, expected] of [['entrada', '10', 'Entrada QA', 10], ['saida', '7', 'Saída QA', 3]]) {
    await page.getByRole('button', { name: 'Nova movimentação' }).click();
    await dialog(page).getByRole('searchbox', { name: 'Buscar produto para movimentar' }).fill(sku);
    await dialog(page).getByRole('button', { name: new RegExp(product) }).click();
    await dialog(page).getByLabel('Tipo', { exact: true }).selectOption(type);
    await dialog(page).getByLabel('Quantidade', { exact: true }).fill(units);
    await dialog(page).getByLabel('Motivo').fill(reason + ' ' + tag);
    await expect(dialog(page).getByText(expected + ' un.', { exact: true })).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Registrar movimentação' }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByText(reason + ' ' + tag, { exact: false })).toBeVisible();
  }
  await navigation.getByRole('link', { name: 'Visão geral' }).click();
  await expect(page.getByText(product, { exact: true }).first()).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar produtos no catálogo' }).fill(sku);
  await page.getByRole('searchbox', { name: 'Buscar produtos no catálogo' }).press('Enter');
  await expect(page.getByRole('row', { name: new RegExp(product) })).toContainText('Estoque baixo');
  await page.reload();
  const row = page.getByRole('row', { name: new RegExp(product) });
  await expect(row).toContainText('Estoque baixo');
  await expect(row.getByRole('cell').nth(2)).toContainText('3');
});

test('empty, loading and recovery states, plus viewer permissions', async ({ page, request }) => {
  const adminResponse = await request.post('/api/auth/login', { data: { email: ADMIN_EMAIL, senha: ADMIN_PASSWORD } });
  expect(adminResponse.ok()).toBe(true);
  const { token } = await adminResponse.json();
  const email = 'viewer-' + randomUUID() + '@example.test';
  const senha = randomUUID();
  const account = await request.post('/api/usuarios', {
    headers: { Authorization: 'Bearer ' + token }, data: { nome: 'Viewer QA', email, senha, role: 'viewer' },
  });
  expect(account.status()).toBe(201);
  await login(page, email, senha);
  await expect(page.getByRole('link', { name: 'Nova movimentação' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Usuários' })).toHaveCount(0);
  let release;
  const pending = new Promise((done) => { release = done; });
  const intercept = '**/api/produtos?**';
  await page.route(intercept, async (route) => { await pending; await route.abort('failed'); });
  await page.getByRole('navigation').getByRole('link', { name: 'Produtos' }).click();
  await expect(page.getByRole('status')).toContainText('Carregando');
  release();
  await expect(page.getByRole('alert')).toContainText('Não foi possível conectar');
  await page.unroute(intercept);
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Novo produto' })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Buscar produtos', exact: true }).fill('no-match-' + randomUUID());
  await expect(page.getByText('Nenhum registro encontrado')).toBeVisible();
  await page.getByRole('button', { name: 'Menu do perfil' }).click();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Entre no GestorIQ' })).toBeVisible();
});
