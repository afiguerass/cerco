// Guardar una oferta tenía que notarse. Antes el botón solo cambiaba el color
// de la letra y la gente no sabía si había pasado algo. Ahora se pone azul
// macizo y dice «Guardada».
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const OFERTA = {
  titulo: 'Higienista dental', municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

test('Guardar una oferta se ve: el botón se pone azul y dice «Guardada»', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(300_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'guardar-clinica@prueba.es');
  await A.configurarClinica(c);
  await A.publicarOferta(c, OFERTA);

  await A.registrarProfesional(p, 'guardar-pro@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 3, S: 2, C: 4 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());
  await p.evaluate(() => ir('ofertas'));
  await p.locator('.of-t', { hasText: /^Higienista dental$/ }).locator('visible=true').first().click();

  // El botón grande de la ficha de la oferta
  const btn = p.locator('.guardar.g').locator('visible=true').first();
  await expect(btn).toBeVisible({ timeout: 20_000 });
  await expect(btn).toHaveText('Guardar');
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  // sin guardar: fondo blanco
  await expect(btn).toHaveCSS('background-color', 'rgb(255, 255, 255)');

  await btn.click();
  await p.mouse.move(0, 0); // el ratón encima lo deja en azul oscuro de «hover»

  // guardada: azul macizo, letra blanca y el texto cambia
  const btn2 = p.locator('.guardar.g').locator('visible=true').first();
  await expect(btn2).toHaveText('Guardada', { timeout: 10_000 });
  await expect(btn2).toHaveAttribute('aria-pressed', 'true');
  await expect(btn2).toHaveCSS('background-color', 'rgb(26, 86, 219)');
  await expect(btn2).toHaveCSS('color', 'rgb(255, 255, 255)');

  // y al quitarla vuelve a su sitio
  await btn2.click();
  await p.mouse.move(0, 0);
  const btn3 = p.locator('.guardar.g').locator('visible=true').first();
  await expect(btn3).toHaveText('Guardar', { timeout: 10_000 });
  await expect(btn3).toHaveCSS('background-color', 'rgb(255, 255, 255)');

  expect(p.erroresPagina).toEqual([]);
  await vp.context.close();
  await vc.context.close();
});
