// Sección «Mensajes» en los dos lados: la lista de conversaciones ordenada por
// la última, con la última frase y cuántos mensajes nuevos hay. Antes había que
// ir abriendo solicitud por solicitud (o ficha por ficha) para enterarse.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const base = {
  municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

test('Mensajes: la lista de conversaciones, en los dos lados', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'el panel de la clínica se maneja desde el ordenador');
  test.setTimeout(360_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'msg-clinica@prueba.es');
  await A.configurarClinica(c);
  await A.publicarOferta(c, { ...base, titulo: 'Higienista dental' });

  await A.registrarProfesional(p, 'msg-pro@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 3, S: 2, C: 4 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());

  // 1. Sin conversaciones, las dos secciones lo dicen claro
  await p.evaluate(() => ir('mensajes'));
  await expect(p.getByText('Todavía no tienes ninguna conversación').locator('visible=true').first()).toBeVisible({ timeout: 20_000 });
  await c.evaluate(() => showScreen('mensajes'));
  await expect(c.getByText('Todavía no hay ninguna conversación').locator('visible=true').first()).toBeVisible({ timeout: 20_000 });

  // 2. Solicita y escribe a la clínica
  await p.evaluate(() => ir('ofertas'));
  await p.locator('.of-t', { hasText: /^Higienista dental$/ }).locator('visible=true').first().click();
  await p.getByRole('button', { name: 'Solicitar esta oferta' }).click();
  await p.waitForTimeout(2100);
  await p.click('#m-btn');
  await expect(p.getByText('Solicitud enviada').locator('visible=true').first()).toBeVisible();

  await p.evaluate(() => ir('solicitud', S.sols[0].id));
  await p.fill('#sd-msg-in', '¿La jornada de tardes es fija?');
  await p.getByRole('button', { name: 'Enviar' }).locator('visible=true').first().click();
  await expect.poll(() => p.evaluate(() => (S.sols[0].mensajes || []).length), { timeout: 30_000 }).toBe(1);
  // se va de la solicitud: si se queda ahí, lo que conteste la clínica le llega
  // ya leído y no tiene que salir ningún número
  await p.evaluate(() => ir('ofertas'));

  // 3. A la clínica le sale la conversación, con su número
  await expect.poll(() => c.evaluate(() => {
    const e = document.querySelector('.shell-nav-item[data-screen="mensajes"] .cerco-cnt');
    return e ? e.textContent : '';
  }), { timeout: 40_000 }).toBe('1');

  await c.evaluate(() => showScreen('mensajes'));
  const f = c.locator('.clcv').first();
  await expect(f).toBeVisible({ timeout: 20_000 });
  await expect(f.locator('.clcv-l1 b')).toContainText('Laura Prueba');
  await expect(f.locator('.clcv-of')).toContainText('Higienista dental');
  await expect(f.locator('.clcv-l2')).toContainText('¿La jornada de tardes es fija?');
  await expect(f.locator('.clcv-n')).toHaveText('1');
  await expect(c.getByText('Tienes 1 mensaje sin leer').locator('visible=true').first()).toBeVisible();

  // 4. Al tocarla se abre la ficha, en los mensajes, y el número se va
  await f.click();
  await expect(c.locator('#ficha-msgs')).toBeVisible({ timeout: 20_000 });
  await expect(c.locator('#ficha-msgs')).toContainText('¿La jornada de tardes es fija?');
  await expect.poll(() => c.evaluate(() => {
    const e = document.querySelector('.shell-nav-item[data-screen="mensajes"] .cerco-cnt');
    return e ? e.textContent : '';
  }), { timeout: 20_000 }).toBe('');

  // 5. La clínica contesta
  await c.fill('#ficha-msg-in', 'Sí, de 15 a 20 h de lunes a viernes.');
  await c.locator('#ficha-msg-in').press('Enter');
  await expect.poll(() => c.evaluate(() => (CERCO_candidaturas()[0].mensajes || []).length), { timeout: 30_000 }).toBe(2);

  // 6. Y al profesional le sale en su sección, con el número
  await expect.poll(() => p.evaluate(() => {
    const e = document.querySelector('.nav-item[data-v="mensajes"] .cerco-cnt');
    return e ? e.textContent : '';
  }), { timeout: 40_000 }).toBe('1');

  await p.evaluate(() => ir('mensajes'));
  const g = p.locator('.cv').first();
  await expect(g).toBeVisible({ timeout: 20_000 });
  await expect(g.locator('.cv-l1 b')).toContainText('Clínica Dental Prueba');
  await expect(g.locator('.cv-of')).toContainText('Higienista dental');
  await expect(g.locator('.cv-l2')).toContainText('Sí, de 15 a 20 h de lunes a viernes.');
  await expect(g.locator('.cv-n')).toHaveText('1');

  // 7. Y al tocarla se abre la solicitud, en los mensajes
  await g.click();
  await expect(p.locator('#sd-msgs')).toBeVisible({ timeout: 20_000 });
  await expect(p.locator('#sd-msgs')).toContainText('Sí, de 15 a 20 h de lunes a viernes.');

  expect(p.erroresPagina).toEqual([]);
  expect(c.erroresPagina).toEqual([]);
  await vp.context.close();
  await vc.context.close();
});
