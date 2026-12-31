// Al pulsar «Continuar» en el perfil del profesional con algo sin rellenar, no
// basta con decir qué falta: la pantalla tiene que bajar sola hasta ese campo y
// marcarlo. Antes el aviso salía junto al botón y había que buscar el hueco.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

test('«Continuar» lleva al primer campo que falta y lo marca', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(180_000);
  await vaciarEmulador();

  const v = await nuevaVentana(browser, testInfo), p = v.page;
  await A.registrarProfesional(p, 'hueco-pro@prueba.es');
  for (let i = 0; i < 4; i++) await p.click('#bv-next');
  await expect(p.locator('#al-nom')).toBeVisible({ timeout: 20_000 });

  // --- Paso 1: «Sobre ti» ---
  // Con el nombre vacío, señala el nombre
  await p.fill('#al-nom', '');
  await p.getByRole('button', { name: 'Continuar' }).locator('visible=true').first().click();
  const marcado = p.locator('.cerco-falta').locator('visible=true').first();
  await expect(marcado).toBeVisible({ timeout: 10_000 });
  await expect(marcado).toContainText('Escribe tu nombre y apellido');
  expect(await marcado.locator('#al-nom').count()).toBe(1);

  // Al escribir, la marca se va
  await p.fill('#al-nom', 'Laura Prueba');
  await expect(p.locator('.cerco-falta')).toHaveCount(0);

  // Y el siguiente hueco es la profesión, no el nombre
  await p.getByRole('button', { name: 'Continuar' }).locator('visible=true').first().click();
  const m2 = p.locator('.cerco-falta').locator('visible=true').first();
  await expect(m2).toContainText('Elige tu profesión');
  expect(await m2.locator('#al-prof').count()).toBe(1);

  // --- Paso 2: «Qué buscas», que es el que le fallaba ---
  await p.selectOption('#al-prof', 'Higienista dental');
  await p.selectOption('#al-exp', 'De 1 a 3 años');
  await p.click('#al-ciu');
  await p.keyboard.type('Salt');
  await p.locator('.geo-op', { hasText: 'Girona' }).first().click();
  await p.fill('#al-tel', '612345678');
  await p.getByRole('button', { name: 'Continuar' }).locator('visible=true').first().click();
  await expect(p.locator('#alta-2')).toBeVisible({ timeout: 10_000 });

  await p.click('#al-btn2');
  const m3 = p.locator('.cerco-falta').locator('visible=true').first();
  await expect(m3).toContainText('Elige qué jornada buscas', { timeout: 10_000 });
  expect(await m3.locator('#al-jor').count()).toBe(1);
  // el campo marcado está centrado en la pantalla, no escondido abajo
  await expect.poll(() => m3.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return r.top > -10 && r.bottom < window.innerHeight + 10;
  }), { timeout: 10_000 }).toBe(true);

  // Al elegir jornada, la marca se va y el siguiente hueco es el de empezar
  await p.locator('#al-jor .chip').first().click();
  await expect(p.locator('.cerco-falta')).toHaveCount(0);
  await p.click('#al-btn2');
  await expect(p.locator('.cerco-falta').locator('visible=true').first()).toContainText('Dinos cuándo puedes empezar');

  expect(p.erroresPagina).toEqual([]);
  await v.context.close();
});
