// El recorrido de una solicitud va en orden de fecha: lo más viejo arriba y lo
// más nuevo abajo, porque la gente baja para seguir lo que ha pasado. El bloque
// para aceptar la entrevista salía arriba del todo, encima del recorrido.
const { test, expect, nuevaVentana, vaciarEmulador, capturar } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const OFERTA = {
  titulo: 'Higienista dental', municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

// A qué altura de la página está cada bloque
const altura = async (page, selector) => {
  const c = await page.locator(selector).first().boundingBox();
  return c ? c.y : null;
};

test('La entrevista sale debajo del seguimiento, no encima', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(120_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'orden-clinica@prueba.es');
  await A.configurarClinica(c, {}, { ...A.CLINICA, clinica: 'Clínica del Orden' });
  await A.publicarOferta(c, OFERTA);

  await A.registrarProfesional(p, 'orden-pro@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 3, S: 2, C: 4 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());

  // Solicita con un mensaje, para que haya «Tu mensaje inicial»
  await p.evaluate(() => ir('ofertas'));
  await p.locator('.of-t', { hasText: /^Higienista dental$/ }).locator('visible=true').first().click();
  await p.getByRole('button', { name: 'Solicitar esta oferta' }).click();
  await p.fill('#m-msg', 'Me interesa mucho este puesto.');
  await p.waitForTimeout(2100);
  await p.click('#m-btn');
  await expect(p.getByText('Solicitud enviada').locator('visible=true').first()).toBeVisible();

  // La clínica propone día y hora
  await c.evaluate(() => showScreen('portal'));
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas().length), { timeout: 30_000 }).toBe(1);
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.waitForTimeout(1500);
  await c.getByRole('button', { name: 'Invitar a entrevista' }).locator('visible=true').first().click();
  await c.locator('[onclick^="_citaSet(\'dia\'"]').filter({ hasText: '12 nov' }).click();
  await c.locator('[onclick="_citaSet(\'hora\',\'10:30\')"]').click();
  await c.locator('[onclick="_citaSet(\'modo\',\'clinica\')"]').click();
  await c.click('#cita-ok');

  // El profesional abre su solicitud
  await expect.poll(() => p.evaluate(() => (S.sols[0] || {}).estado), { timeout: 30_000 }).toBe('entrevista');
  await p.evaluate(() => ir('solicitud', S.sols[0].id));
  await expect(p.locator('.cita')).toBeVisible({ timeout: 20_000 });

  // El orden: mensaje inicial → seguimiento → entrevista → mensajes
  const yMensajeIni = await altura(p, '.card:has(h3:text-is("Tu mensaje inicial"))');
  const ySeguimiento = await altura(p, '.card:has(h3:text-is("Seguimiento"))');
  const yCita = await altura(p, '.cita');
  const yMensajes = await altura(p, '#sd-msgs');

  expect(yMensajeIni).toBeLessThan(ySeguimiento);
  expect(ySeguimiento).toBeLessThan(yCita);      // ANTES la cita salía encima
  // Sin mensajes todavía, la conversación es más vieja que la entrevista, así
  // que la entrevista queda la última: es lo más nuevo que ha pasado.
  expect(yMensajes).toBeLessThan(yCita);
  expect(await p.locator('#sd-recorrido .sd-paso').last().locator('.cita')).toHaveCount(1);
  await capturar(p, 'pro-50-solicitud-con-entrevista');

  expect(p.erroresPagina).toEqual([]);
  expect(c.erroresPagina).toEqual([]);
  await vp.context.close(); await vc.context.close();
});
