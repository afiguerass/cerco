// Al subir el CV en PDF se lee su texto dentro del propio navegador y se
// propone rellenar los huecos del perfil. Nada se guarda sin marcarlo, y lo
// que ya tenía puesto no se pisa solo.
const path = require('path');
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const CV = path.join(__dirname, '..', 'recursos', 'archivos', 'cv-completo.pdf');
const CV_FOTO = path.join(__dirname, '..', 'recursos', 'archivos', 'cv-escaneado.pdf');

test('Las cuentas de lo que pone en un CV', async ({ page }) => {
  await page.goto('/candidato.html');
  const d = await page.evaluate(() => CERCO_leerDatosCV([
    'Laura Prueba Martinez',
    'Telefono: 612 34 56 78',
    'Correo: laura.prueba@correo.es',
    'Tecnico Superior en Higiene Bucodental - 2014',
    'Numero de colegiada: 4821',
    'Clinica Dental Sant Narcis 2015 - 2019',
    'Centro Dental Olot 2019 - actualidad',
  ]));
  expect(d.telefono).toBe('612345678');
  expect(d.email).toBe('laura.prueba@correo.es');
  expect(d.titulacion).toBe('Técnico Superior en Higiene Bucodental');
  expect(d.colegiado).toBe('4821');
  expect(d.experiencia).toBe('Más de 10 años');          // 2015 → 2026, sin contar dos veces 2019
  expect(d.trabajos.map((t) => t.centro)).toEqual(['Clinica Dental Sant Narcis', 'Centro Dental Olot']);
  expect(d.trabajos[0].tiempo).toBe('2015 - 2019');

  // Un CV sin nada de eso no se inventa datos
  const vacio = await page.evaluate(() => CERCO_leerDatosCV(['Hola', 'Me gusta mi trabajo']));
  expect(vacio).toEqual({ email: '', telefono: '', titulacion: '', colegiado: '', experiencia: '', trabajos: [] });

  // Un número de colegiado no se confunde con un teléfono
  const col = await page.evaluate(() => CERCO_leerDatosCV(['Colegiado nº 612345678']));
  expect(col.telefono).toBe('');
});

test('Subir el CV: propone rellenar el perfil, y solo entra lo que se marca', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'una sola vez: las dos pantallas comparten el emulador');
  test.setTimeout(300_000);
  await vaciarEmulador();

  const v = await nuevaVentana(browser, testInfo), p = v.page;
  await A.registrarProfesional(p, 'cv-perfil@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 2, S: 4, C: 3 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());

  // Lo que tiene antes: teléfono y titulación puestos, sin colegiación
  expect(await p.evaluate(() => (S.perfil || {}).telefono)).toBe('600111222');
  expect(await p.evaluate(() => (S.perfil || {}).colegiado || '')).toBe('');

  await p.evaluate(() => { ir('perfil'); pfIr('pf-media'); });
  await p.setInputFiles('#pf-media input[accept*="pdf"]', CV);

  // 1. El CV se sube, y después sale la pantalla de revisar
  await expect.poll(() => p.evaluate(() => !!(S.perfil || {}).cv), { timeout: 60_000 }).toBe(true);
  await expect(p.locator('#cvr-t')).toBeVisible({ timeout: 40_000 });
  await expect(p.locator('#modal')).toContainText('el CV no se ha enviado a ningún sitio para esto');

  // 2. Lo que no tenía viene marcado; lo que ya tenía, no
  const casilla = (k) => p.locator(`#modal .cvr-c[data-k="${k}"]`);
  await expect(casilla('colegiado')).toBeChecked();      // no lo tenía
  await expect(casilla('trabajos')).toBeChecked();       // son clínicas nuevas
  await expect(casilla('telefono')).not.toBeChecked();   // ya tenía uno
  await expect(casilla('experiencia')).not.toBeChecked();
  await expect(p.locator('#modal')).toContainText('Ahora tienes: 600111222');
  await expect(p.locator('#modal')).toContainText('Ahora tienes: De 3 a 5 años');
  // la titulación ya la tiene igual, así que ni sale
  await expect(casilla('titulacion')).toHaveCount(0);

  // 3. Él decide: marca el teléfono del CV y deja la experiencia como estaba
  await casilla('telefono').check();
  await p.click('#cvr-ok');

  await expect.poll(() => p.evaluate(() => (S.perfil || {}).colegiado || ''), { timeout: 30_000 }).toBe('4821');
  expect(await p.evaluate(() => (S.perfil || {}).telefono)).toBe('612345678');        // lo marcó él
  expect(await p.evaluate(() => (S.perfil || {}).experiencia)).toBe('De 3 a 5 años'); // no lo marcó: sigue la de antes
  const tr = await p.evaluate(() => ((S.perfil || {}).trabajos || []).map((x) => x.centro));
  expect(tr).toContain('Clínica Sonrisa');            // el que ya tenía sigue
  expect(tr).toContain('Centro Dental Olot');         // y se añaden los del CV

  // 4. Volver a subir el mismo CV: ya no vuelve a proponer lo que entró
  await p.setInputFiles('#pf-media input[accept*="pdf"]', CV);
  await expect(p.locator('#cvr-t')).toBeVisible({ timeout: 60_000 });
  await expect(casilla('colegiado')).toHaveCount(0);   // ya lo tiene igual
  await expect(casilla('telefono')).toHaveCount(0);
  await expect(casilla('trabajos')).toHaveCount(0);    // esas clínicas ya están
  await expect(casilla('experiencia')).toHaveCount(1); // lo único que dijo que no
  await expect(casilla('experiencia')).not.toBeChecked();
  await p.getByRole('button', { name: 'Ahora no' }).click();
  await expect(p.locator('#cvr-t')).toHaveCount(0);
  expect(await p.evaluate(() => (S.perfil || {}).experiencia)).toBe('De 3 a 5 años');

  // 5. Un CV que es una foto escaneada: se sube igual, pero se dice claro
  //    que no se puede leer, en vez de dejarle esperando.
  await p.setInputFiles('#pf-media input[accept*="pdf"]', CV_FOTO);
  await expect(p.getByText('es una imagen escaneada')).toBeVisible({ timeout: 60_000 });
  expect(await p.evaluate(() => !!(S.perfil || {}).cv)).toBe(true);

  expect(p.erroresPagina).toEqual([]);
  await v.context.close();
});
