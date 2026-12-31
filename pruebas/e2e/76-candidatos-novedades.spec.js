// Entrar en «Candidatos» desde el menú (o desde su número rojo) tiene que llevar
// a lo que ha pasado, sea de la oferta que sea. Antes se quedaba el filtro de la
// última oferta abierta y salía «Esta oferta aún no tiene solicitudes» con el
// número encendido. Y al contratar, «Contratada» salía dos veces.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const base = {
  municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};
const OFERTA_A = { ...base, titulo: 'Higienista dental de tardes' };
const OFERTA_B = { ...base, titulo: 'Higienista dental' };

const numero = (page, sel) => page.evaluate((s) => {
  const e = document.querySelector(s + ' .cerco-cnt');
  return e ? e.textContent : '';
}, sel);

test('Candidatos se abre en las novedades, sin quedarse en la última oferta', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(360_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'nov-clinica@prueba.es');
  await A.configurarClinica(c, {}, { ...A.CLINICA, clinica: 'Clínica Dos Ofertas' });
  await A.publicarOferta(c, OFERTA_A);
  await A.publicarOferta(c, OFERTA_B);

  // El profesional solicita solo la segunda oferta
  await A.registrarProfesional(p, 'nov-pro@prueba.es');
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

  const menuCand = '.shell-nav-item[data-screen="portal"]';
  await expect.poll(() => numero(c, menuCand), { timeout: 30_000 }).toBe('1');

  // 1. La clínica mira los candidatos de la OTRA oferta: ahí no hay nadie
  await c.evaluate(() => {
    const o = getSavedOffers().find((x) => x.titulo === 'Higienista dental de tardes');
    verCandidatosDeOferta(o.id);
  });
  await expect(c.getByText('Esta oferta aún no tiene solicitudes').locator('visible=true').first()).toBeVisible({ timeout: 20_000 });
  // el filtro de esa oferta se respeta, porque ha entrado desde ella a propósito
  await expect.poll(() => c.evaluate(() => !!ofertaEnPortal), { timeout: 10_000 }).toBe(true);

  // 2. Ahora entra por el menú: se quita el filtro y ve la solicitud que hay
  await c.evaluate(() => showScreen('inicio'));
  await c.evaluate(() => showScreen('portal'));
  await expect.poll(() => c.evaluate(() => !!ofertaEnPortal), { timeout: 10_000 }).toBe(false);
  await expect(c.getByText('Esta oferta aún no tiene solicitudes')).toHaveCount(0);

  // 3. Se abre en «Novedades» y la tarjeta lleva su etiqueta «Nuevo»
  await expect(c.locator('#etapa-tabs .etapa.on').locator('visible=true').first()).toContainText('Novedades', { timeout: 20_000 });
  const tarjeta = c.locator('[onclick^="abrirFichaCandidato"]', { hasText: 'Laura Prueba' }).locator('visible=true').first();
  await expect(tarjeta.locator('.cerco-nuevo')).toBeVisible({ timeout: 20_000 });

  // 4. Al abrir la ficha, el número se va y «Novedades» desaparece
  await tarjeta.click();
  await expect(c.locator('#screen-ficha')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => numero(c, menuCand), { timeout: 20_000 }).toBe('');
  await c.evaluate(() => showScreen('inicio'));
  await c.evaluate(() => showScreen('portal'));
  await expect(c.locator('#etapa-tabs .etapa.on').locator('visible=true').first()).toContainText('Por contestar', { timeout: 20_000 });

  // 5. «Me interesa» confirma dónde se ha guardado, y el botón lleva a esa pestaña
  await c.locator('#portal-reales .act-like').locator('visible=true').first().click();
  const toast = c.locator('#guard-toast');
  await expect(toast).toContainText('Guardado en «Me interesan»', { timeout: 20_000 });
  await toast.locator('button').click();
  await expect(c.locator('#etapa-tabs .etapa.on').locator('visible=true').first()).toContainText('Me interesan', { timeout: 20_000 });

  // 6. Al contratar, «Contratada» sale una sola vez en la tarjeta
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.waitForTimeout(1500);
  await c.getByRole('button', { name: 'Invitar a entrevista' }).locator('visible=true').first().click();
  await c.locator('[onclick^="_citaSet(\'dia\'"]').filter({ hasText: '12 nov' }).click();
  await c.locator('[onclick="_citaSet(\'hora\',\'10:30\')"]').click();
  await c.locator('[onclick="_citaSet(\'modo\',\'clinica\')"]').click();
  await c.click('#cita-ok');
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].estado), { timeout: 30_000 }).toBe('entrevista');
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.getByRole('button', { name: 'Contratar' }).locator('visible=true').first().click();
  await expect(c.locator('#hire-ok')).toBeVisible({ timeout: 20_000 });
  await c.locator('#hire-ok').click();
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].estado), { timeout: 30_000 }).toBe('contratada');
  await c.evaluate(() => showScreen('inicio'));
  await c.evaluate(() => showScreen('portal'));
  await c.evaluate(() => CERCO_etapa('contr'));
  const veces = await c.evaluate(() => {
    const t = document.querySelector('#portal-reales .cand-real:not(.oculta-e):not(.oculta-g)');
    return t ? (t.textContent.match(/Contratada/g) || []).length : -1;
  });
  expect(veces).toBe(1);

  expect(c.erroresPagina).toEqual([]);
  await vp.context.close(); await vc.context.close();
});
