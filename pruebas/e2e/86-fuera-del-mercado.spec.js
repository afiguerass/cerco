// Cuando una clínica contrata a alguien, esa persona sale del mercado: deja de
// aparecer en «Buscar talento» y no le llegan invitaciones nuevas. Su perfil se
// queda igual. Vuelve en cuanto dice «vuelvo a buscar trabajo», o cuando la
// clínica marca que ya no trabaja allí.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const OFERTA = {
  titulo: 'Higienista dental', municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

// ¿Sale esta persona en «Buscar talento»? Se mira en la base, que es lo que
// leen todas las clínicas.
const enElMercado = (page) => page.evaluate(() =>
  Nube.db().collection('talento').doc(Nube.uid).get().then((d) => d.exists));

test('Al contratar, esa persona sale del mercado; y vuelve cuando lo dice', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'el panel de la clínica se maneja desde el ordenador');
  test.setTimeout(420_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'fuera-clinica@prueba.es');
  await A.configurarClinica(c);
  await A.publicarOferta(c, OFERTA);

  await A.registrarProfesional(p, 'fuera-pro@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 3, S: 2, C: 4 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());

  // 1. De entrada sale en las búsquedas
  await expect.poll(() => enElMercado(p), { timeout: 30_000 }).toBe(true);

  // 2. Solicita y la clínica la contrata
  await p.evaluate(() => ir('ofertas'));
  await p.locator('.of-t', { hasText: /^Higienista dental$/ }).locator('visible=true').first().click();
  await p.getByRole('button', { name: 'Solicitar esta oferta' }).click();
  await p.waitForTimeout(2100);
  await p.click('#m-btn');
  await expect(p.getByText('Solicitud enviada').locator('visible=true').first()).toBeVisible();

  await c.evaluate(() => showScreen('portal'));
  await expect.poll(() => c.evaluate(() => (CERCO_candidaturas() || []).length), { timeout: 30_000 }).toBe(1);
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.waitForTimeout(1500);
  await c.getByRole('button', { name: 'Invitar a entrevista' }).locator('visible=true').first().click();
  await c.locator('[onclick^="_citaSet(\'dia\'"]').filter({ hasText: '12 nov' }).click();
  await c.locator('[onclick="_citaSet(\'hora\',\'10:30\')"]').click();
  await c.locator('[onclick="_citaSet(\'modo\',\'clinica\')"]').click();
  await c.fill('#cita-lugar', 'C/ Nou 10, Girona');
  await c.click('#cita-ok');
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].estado), { timeout: 30_000 }).toBe('entrevista');
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.getByRole('button', { name: 'Contratar' }).locator('visible=true').first().click();
  await expect(c.locator('#hire-ok')).toBeVisible({ timeout: 20_000 });
  await c.locator('#hire-ok').click();
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].estado), { timeout: 30_000 }).toBe('contratada');

  // 3. Deja de salir en las búsquedas, sola
  await expect.poll(() => enElMercado(p), { timeout: 60_000 }).toBe(false);
  await expect.poll(() => p.evaluate(() => !!((S.perfil || {}).trabajandoEn || {}).sid), { timeout: 30_000 }).toBe(true);

  // 4. Y su perfil lo dice, con el botón para volver
  await p.evaluate(() => ir('perfil'));
  const av = p.locator('.trab').locator('visible=true').first();
  await expect(av).toBeVisible({ timeout: 20_000 });
  await expect(av).toContainText('Ahora trabajas en');
  await expect(av).toContainText('Clínica Dental Prueba');
  await expect(av).toContainText('No apareces en las búsquedas');
  await expect(av.getByRole('button', { name: 'Vuelvo a buscar trabajo' })).toBeVisible();
  // nada se ha borrado: su perfil sigue entero
  expect(await p.evaluate(() => (S.perfil || {}).profesion)).toBe('Higienista dental');

  // 5. La clínica marca que ya no trabaja allí: vuelve al mercado sin hacer nada
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await expect(c.locator('#ya-no-trabaja')).toBeVisible({ timeout: 20_000 });
  c.once('dialog', (d) => d.accept());
  await c.click('#ya-no-trabaja');
  await expect.poll(() => c.evaluate(() => !!CERCO_candidaturas()[0].yaNoTrabaja), { timeout: 30_000 }).toBe(true);

  await expect.poll(() => enElMercado(p), { timeout: 60_000 }).toBe(true);
  await expect.poll(() => p.evaluate(() => !!((S.perfil || {}).trabajandoEn || {}).sid), { timeout: 30_000 }).toBe(false);
  await p.evaluate(() => ir('perfil'));
  await expect(p.locator('.trab')).toHaveCount(0);

  // y vuelve igual que estaba: en «Visible», con su nombre de pila
  const t = await p.evaluate(() => Nube.db().collection('talento').doc(Nube.uid).get().then((d) => d.data()));
  expect(t.modo).toBe('visible');
  expect(t.nombre).toBe('Laura');
  expect(t.profesion).toBe('Higienista dental');

  expect(p.erroresPagina).toEqual([]);
  expect(c.erroresPagina).toEqual([]);
  await vp.context.close();
  await vc.context.close();
});

test('Y el botón «Vuelvo a buscar trabajo» la devuelve al mercado', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'el panel de la clínica se maneja desde el ordenador');
  test.setTimeout(420_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'vuelvo-clinica@prueba.es');
  await A.configurarClinica(c);
  await A.publicarOferta(c, OFERTA);

  await A.registrarProfesional(p, 'vuelvo-pro@prueba.es');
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
  await p.getByRole('button', { name: 'Solicitar esta oferta' }).click();
  await p.waitForTimeout(2100);
  await p.click('#m-btn');
  await expect(p.getByText('Solicitud enviada').locator('visible=true').first()).toBeVisible();

  await c.evaluate(() => showScreen('portal'));
  await expect.poll(() => c.evaluate(() => (CERCO_candidaturas() || []).length), { timeout: 30_000 }).toBe(1);
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.waitForTimeout(1500);
  await c.getByRole('button', { name: 'Invitar a entrevista' }).locator('visible=true').first().click();
  await c.locator('[onclick^="_citaSet(\'dia\'"]').filter({ hasText: '12 nov' }).click();
  await c.locator('[onclick="_citaSet(\'hora\',\'10:30\')"]').click();
  await c.locator('[onclick="_citaSet(\'modo\',\'clinica\')"]').click();
  await c.fill('#cita-lugar', 'C/ Nou 10, Girona');
  await c.click('#cita-ok');
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].estado), { timeout: 30_000 }).toBe('entrevista');
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.getByRole('button', { name: 'Contratar' }).locator('visible=true').first().click();
  await c.locator('#hire-ok').click();
  await expect.poll(() => enElMercado(p), { timeout: 60_000 }).toBe(false);

  // Le da al botón de su perfil
  await p.evaluate(() => ir('perfil'));
  const b = p.locator('.trab').getByRole('button', { name: 'Vuelvo a buscar trabajo' }).locator('visible=true').first();
  await expect(b).toBeVisible({ timeout: 20_000 });
  p.once('dialog', (d) => d.accept());
  await b.click();

  await expect.poll(() => enElMercado(p), { timeout: 60_000 }).toBe(true);
  await expect.poll(() => p.evaluate(() => !!((S.perfil || {}).trabajandoEn || {}).sid), { timeout: 30_000 }).toBe(false);
  await p.evaluate(() => ir('perfil'));
  await expect(p.locator('.trab')).toHaveCount(0);

  // y vuelve con el mismo modo que tenía
  const t = await p.evaluate(() => Nube.db().collection('talento').doc(Nube.uid).get().then((d) => d.data()));
  expect(t.modo).toBe('visible');
  expect(t.nombre).toBe('Laura');

  expect(p.erroresPagina).toEqual([]);
  await vp.context.close();
  await vc.context.close();
});
