// La sala de la videollamada la pone la clínica: pega el enlace de su Google
// Meet, su Zoom o su Teams. Antes CERCO creaba una sala en meet.jit.si que
// daba error 502 y dejaba al profesional sin poder entrar.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const OFERTA = {
  titulo: 'Higienista dental', municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

test('La clínica pega su enlace de videollamada y el profesional entra con él', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(240_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'video-clinica@prueba.es');
  await A.configurarClinica(c, {}, { ...A.CLINICA, clinica: 'Clínica del Vídeo' });
  await A.publicarOferta(c, OFERTA);

  await A.registrarProfesional(p, 'video-pro@prueba.es');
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

  // La clínica invita a una entrevista por videollamada
  await c.evaluate(() => showScreen('portal'));
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas().length), { timeout: 30_000 }).toBe(1);
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.waitForTimeout(1500);
  await c.getByRole('button', { name: 'Invitar a entrevista' }).locator('visible=true').first().click();
  await c.locator('[onclick^="_citaSet(\'dia\'"]').filter({ hasText: '12 nov' }).click();
  await c.locator('[onclick="_citaSet(\'hora\',\'10:30\')"]').click();
  await c.locator('[onclick="_citaSet(\'modo\',\'video\')"]').click();

  // 1. CERCO no inventa ninguna sala: el campo llega vacío
  await expect(c.locator('#cita-sala')).toHaveValue('');
  await expect(c.locator('#cita-sala')).toHaveAttribute('placeholder', /meet\.google/);

  // 2. Sin enlace no deja enviar, y lo dice
  await c.click('#cita-ok');
  await expect(c.locator('#cita-err')).toContainText('Falta el enlace de la videollamada', { timeout: 10_000 });
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].estado), { timeout: 10_000 }).not.toBe('entrevista');

  // 3. Con el enlace pegado, se envía
  await c.fill('#cita-sala', 'https://meet.google.com/abc-defg-hij');
  await c.click('#cita-ok');
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].estado), { timeout: 30_000 }).toBe('entrevista');
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].cita.sala), { timeout: 10_000 })
    .toBe('https://meet.google.com/abc-defg-hij');

  // 4. El profesional ve el botón con el enlace de la clínica, y de qué es
  await p.waitForTimeout(3500);
  await p.evaluate(() => ir('solicitud', S.sols[0].id));
  const boton = p.locator('.cita-sala').locator('visible=true').first();
  await expect(boton).toBeVisible({ timeout: 20_000 });
  await expect(boton).toContainText('Entrar en la videollamada (Google Meet)');
  await expect(boton).toHaveAttribute('href', 'https://meet.google.com/abc-defg-hij');

  // 5. Y en ningún sitio queda la sala que fallaba
  expect(await c.content()).not.toContain('jit.si');
  expect(await p.content()).not.toContain('jit.si');

  expect(p.erroresPagina).toEqual([]);
  expect(c.erroresPagina).toEqual([]);
  await vp.context.close(); await vc.context.close();
});
