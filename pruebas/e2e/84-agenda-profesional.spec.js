// El profesional tiene su Agenda, como la clínica: todas sus entrevistas con
// el día, la hora, cómo son y el botón para apuntarlas en el calendario del
// móvil. Y el número del aviso de la entrevista va ahí, no en Inicio.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const OFERTA = {
  titulo: 'Higienista dental', municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

// El número del menú, mire el ordenador (nav-item) o el móvil (tab)
const numero = (page, v) => page.evaluate((x) => {
  const e = document.querySelector('.nav-item[data-v="' + x + '"] .cerco-cnt, .tab[data-v="' + x + '"] .cerco-cnt');
  return e ? e.textContent : '';
}, v);

test('El profesional tiene su Agenda, con el aviso de la entrevista', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'el panel de la clínica se maneja desde el ordenador');
  test.setTimeout(360_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'ag-clinica@prueba.es');
  await A.configurarClinica(c);
  await A.publicarOferta(c, OFERTA);

  await A.registrarProfesional(p, 'ag-pro@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 3, S: 2, C: 4 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());

  // 1. Sin entrevistas, la Agenda lo dice claro
  await p.evaluate(() => ir('agenda'));
  await expect(p.getByText('Todavía no tienes ninguna entrevista').locator('visible=true').first()).toBeVisible({ timeout: 20_000 });

  // 2. Solicita y la clínica le propone una entrevista por vídeo
  await p.evaluate(() => ir('ofertas'));
  await p.locator('.of-t', { hasText: /^Higienista dental$/ }).locator('visible=true').first().click();
  await p.getByRole('button', { name: 'Solicitar esta oferta' }).click();
  await p.waitForTimeout(2100);
  await p.click('#m-btn');
  await expect(p.getByText('Solicitud enviada').locator('visible=true').first()).toBeVisible();
  // se va de la solicitud: si se queda mirándola, la entrevista le llega ya
  // leída y no tiene que salir ningún número
  await p.evaluate(() => ir('ofertas'));

  await c.evaluate(() => showScreen('portal'));
  await expect.poll(() => c.evaluate(() => (CERCO_candidaturas() || []).length), { timeout: 30_000 }).toBe(1);
  await c.evaluate(() => abrirFichaCandidato(CERCO_candidaturas()[0].id));
  await c.waitForTimeout(1500);
  await c.getByRole('button', { name: 'Invitar a entrevista' }).locator('visible=true').first().click();
  await c.locator('[onclick^="_citaSet(\'dia\'"]').filter({ hasText: '12 nov' }).click();
  await c.locator('[onclick="_citaSet(\'hora\',\'10:30\')"]').click();
  await c.locator('[onclick="_citaSet(\'modo\',\'video\')"]').click();
  await c.fill('#cita-sala', 'https://meet.google.com/abc-defg-hij');
  await c.click('#cita-ok');
  await expect.poll(() => c.evaluate(() => CERCO_candidaturas()[0].estado), { timeout: 30_000 }).toBe('entrevista');

  // 3. Al profesional le sale el número en la Agenda, no en Inicio
  await expect.poll(() => numero(p, 'agenda'), { timeout: 40_000 }).toBe('1');
  expect(await numero(p, 'inicio')).toBe('');

  // 4. La entrevista está en la Agenda, con todo
  await p.evaluate(() => ir('agenda'));
  const card = p.locator('.ag-card').locator('visible=true').first();
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.locator('.ag-f')).toContainText('12 de noviembre');
  await expect(card.locator('.ag-f')).toContainText('10:30');
  await expect(card.locator('.ag-cl')).toContainText('Clínica Dental Prueba');
  await expect(card.locator('.ag-cl')).toContainText('Higienista dental');
  await expect(card.locator('.ag-m')).toContainText('Videollamada');
  await expect(card.locator('.ag-e')).toContainText('Te la han propuesto');
  await expect(card.locator('.cerco-nuevo')).toBeVisible();
  await expect(card.getByRole('link', { name: /Entrar en la videollamada/ }))
    .toHaveAttribute('href', 'https://meet.google.com/abc-defg-hij');

  // 5. Al mirarla, el número se va
  await expect.poll(() => numero(p, 'agenda'), { timeout: 20_000 }).toBe('');

  // 6. Al confirmar, salen los botones del calendario del móvil
  await p.evaluate(() => ir('solicitudes'));
  await p.locator('[onclick^="ir(\'solicitud\'"]').locator('visible=true').first().click();
  await p.locator('#cita-si').click();
  await expect.poll(() => p.evaluate(() => (S.sols[0].cita || {}).estado), { timeout: 30_000 }).toBe('confirmada');

  await p.evaluate(() => ir('agenda'));
  const c2 = p.locator('.ag-card').locator('visible=true').first();
  await expect(c2.locator('.ag-e')).toContainText('Confirmada', { timeout: 20_000 });
  await expect(c2.getByRole('link', { name: 'Google Calendar' })).toHaveAttribute('href', /calendar\.google\.com/);
  await expect(c2.getByRole('button', { name: 'Apple u Outlook' })).toBeVisible();

  expect(p.erroresPagina).toEqual([]);
  await vp.context.close();
  await vc.context.close();
});
