// Comparar ofertas guardadas: desde «Guardadas» se abre el comparador con
// ellas puestas, se ven una al lado de la otra, se marca la mejor de cada fila
// y arriba sale en una frase cuál sale mejor parada y por qué.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const BASE = {
  municipio: 'Girona', jornada: 'Completa · 40 h/semana', horario: ['Mañanas'],
  tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
};
// La primera paga más y está en Girona; la segunda paga menos y está más lejos.
const CERCA = { ...BASE, titulo: 'Higienista dental', salarioMin: '28000', salarioMax: '30000', contrato: 'Indefinido' };
const LEJOS = { ...BASE, titulo: 'Higienista de tardes', municipio: 'Figueres', salarioMin: '19000', salarioMax: '20000', contrato: 'Temporal por circunstancias de la producción' };

test('Comparar las guardadas: tabla, tarjetas en el móvil y una frase con el porqué', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'una sola vez: las dos pantallas comparten el emulador');
  test.setTimeout(420_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'comparar-clinica@prueba.es');
  await A.configurarClinica(c);
  await A.publicarOferta(c, CERCA);
  await A.publicarOferta(c, LEJOS);

  await A.registrarProfesional(p, 'comparar-pro@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 2, S: 4, C: 3 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());

  // 1. Con una sola guardada no hay nada que comparar
  await p.evaluate(() => ir('ofertas'));
  await expect.poll(() => p.evaluate(() => (S.ofertas || []).filter((o) => !o.ejemplo).length), { timeout: 40_000 })
    .toBeGreaterThanOrEqual(2);
  const ids = await p.evaluate(() => (S.ofertas || []).filter((o) => !o.ejemplo).map((o) => String(o.id)));
  expect(ids.length).toBeGreaterThanOrEqual(2);

  await p.evaluate((id) => alternarGuardada(id), ids[0]);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { S.filtro = 'guardadas'; pintarOfertas(); });
  await expect(p.locator('#of-comparar')).toHaveCount(0);

  // 2. Con dos, sale el botón y abre el comparador ya con las dos puestas
  await p.evaluate((id) => alternarGuardada(id), ids[1]);
  await expect.poll(() => p.evaluate(() => ((S.perfil || {}).guardadas || []).length), { timeout: 30_000 }).toBe(2);
  await p.evaluate(() => pintarOfertas());
  await expect(p.locator('#of-comparar')).toBeVisible();
  await p.click('#of-comparar');

  await expect(p.locator('.hr-tabla table')).toBeVisible({ timeout: 20_000 });
  const cols = p.locator('.hr-tabla thead th a');
  await expect(cols).toHaveCount(2);
  await expect(cols.nth(0)).toHaveText('Higienista dental');
  await expect(cols.nth(1)).toHaveText('Higienista de tardes');

  // 3. Las filas de siempre, con la mejor en verde
  const fila = (t) => p.locator('.hr-tabla tbody tr', { has: p.locator('th', { hasText: new RegExp(`^${t}$`) }) });
  for (const t of ['Distancia', 'Encaje', 'Bruto', 'Neto al mes', 'Jornada', 'Contrato']) {
    await expect(fila(t)).toHaveCount(1);
  }
  // la de Girona gana en distancia, en neto y en contrato: es la primera columna
  for (const t of ['Distancia', 'Neto al mes', 'Contrato']) {
    await expect(fila(t).locator('td').nth(0)).toHaveClass(/mejor/);
    await expect(fila(t).locator('td').nth(1)).not.toHaveClass(/mejor/);
  }

  // 4. La frase de arriba dice cuál y por qué, sin decidir por él
  const tip = p.locator('.cmp-tip');
  await expect(tip).toBeVisible();
  // Las dos son de la misma clínica, así que se la nombra por el puesto
  await expect(tip).toContainText('Higienista dental');
  await expect(tip).toContainText('Decides tú');
  const txt = await tip.textContent();
  expect(txt).toMatch(/más cerca|más limpio|contrato es mejor/);
  expect(txt).not.toMatch(/\bIA\b|inteligencia artificial/i);

  // 5. En el ordenador se ve la tabla; las tarjetas están pero escondidas
  await expect(p.locator('.cmp-cards')).toBeHidden();
  await expect(p.locator('.cmp-card')).toHaveCount(2);

  // 6. En una pantalla de móvil, al revés: tarjetas sí, tabla no
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(p.locator('.hr-tabla')).toBeHidden();
  const tarjeta = p.locator('.cmp-card').first();
  await expect(tarjeta).toBeVisible();
  await expect(tarjeta.locator('.cmp-card-t b')).toHaveText('Higienista dental');
  await expect(tarjeta.locator('.cmp-r', { hasText: 'Distancia' })).toHaveClass(/mejor/);
  // y nada se sale por el lado
  const ancho = await tarjeta.evaluate((e) => [e.scrollWidth, e.clientWidth]);
  expect(ancho[0]).toBeLessThanOrEqual(ancho[1] + 1);

  expect(p.erroresPagina).toEqual([]);
  expect(c.erroresPagina).toEqual([]);
  await vp.context.close();
  await vc.context.close();
});
