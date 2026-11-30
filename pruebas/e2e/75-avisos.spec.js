// Avisos sin leer: un número en el menú donde hay novedades, para no tener que
// entrar a mirar si la otra parte ha contestado. Se guarda en la nube lo que ya
// se ha visto, así que vale igual en el móvil y en el ordenador.
const { test, expect, nuevaVentana, vaciarEmulador, capturar } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const OFERTA = {
  titulo: 'Higienista dental', municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

const numero = (page, sel) => page.evaluate((s) => {
  const e = document.querySelector(s + ' .cerco-cnt');
  return e ? e.textContent : '';
}, sel);

test('Clínica: número en Candidatos con la solicitud nueva, y se va al abrirla', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(180_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'avisos-clinica@prueba.es');
  await A.configurarClinica(c, {}, { ...A.CLINICA, clinica: 'Clínica de los Avisos' });
  await A.publicarOferta(c, OFERTA);
  const menuCand = '.shell-nav-item[data-screen="portal"]';
  expect(await numero(c, menuCand)).toBe('');     // todavía no hay nada

  // El profesional solicita
  await A.registrarProfesional(p, 'avisos-pro@prueba.es');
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

  // 1. A la clínica le sale el número sin recargar la página
  await expect.poll(() => numero(c, menuCand), { timeout: 30_000 }).toBe('1');
  await capturar(c, 'clinica-80-aviso-candidatos');

  // 2. Y la tarjeta lleva su etiqueta «Nuevo»
  await c.evaluate(() => showScreen('portal'));
  await expect(c.locator('[onclick^="abrirFichaCandidato"] .cerco-nuevo').locator('visible=true').first()).toBeVisible({ timeout: 20_000 });

  // 3. Al abrir la ficha, el número desaparece
  await c.locator('[onclick^="abrirFichaCandidato"]', { hasText: 'Laura Prueba' }).locator('visible=true').first().click();
  await expect(c.locator('#screen-ficha')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => numero(c, menuCand), { timeout: 20_000 }).toBe('');

  // 4. Un mensaje del profesional vuelve a encender el número.
  //    La clínica se va de la ficha: si la dejara abierta, el mensaje le
  //    aparecería delante y se daría por leído, que es lo que tiene que pasar.
  await c.evaluate(() => showScreen('inicio'));
  await p.waitForTimeout(3500);   // la web lleva sola al detalle de la solicitud
  await p.evaluate(() => ir('solicitud', S.sols[0].id));
  await p.fill('#sd-msg-in', 'Una pregunta sobre el horario.');
  await p.locator('.msg-in button[type="submit"]').click();
  // primero que el mensaje llegue de verdad a la clínica
  await expect.poll(() => c.evaluate(() => ((CERCO_candidaturas()[0] || {}).mensajes || []).length), { timeout: 30_000 }).toBe(1);
  await expect.poll(() => numero(c, menuCand), { timeout: 30_000 }).toBe('1');

  // 5. Se guarda en la nube: desde otro ordenador también está leído lo de antes
  const vo = await nuevaVentana(browser, testInfo), o = vo.page;
  await o.goto('/index.html');
  await o.fill('#login-email', 'avisos-clinica@prueba.es');
  await o.fill('#login-pwd', A.CLINICA.pwd);
  await o.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(o.locator('#screen-inicio')).toBeVisible({ timeout: 20_000 });
  // solo el mensaje nuevo, no la solicitud que ya había leído en el otro
  await expect.poll(() => numero(o, menuCand), { timeout: 30_000 }).toBe('1');

  expect(c.erroresPagina).toEqual([]);
  await vp.context.close(); await vc.context.close(); await vo.context.close();
});
