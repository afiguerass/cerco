// Las listas que se eligen al publicar una oferta y al rellenar el perfil:
// tipos de contrato (revisados con la reforma de 2022), convenios y
// titulaciones del sector. En las tres se puede escribir algo que no salga.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const opciones = (page, sel) => page.$$eval(sel + ' option', (l) => l.map((o) => o.value).filter(Boolean));

test('Contratos, convenios y titulaciones: la lista correcta y sitio para lo que no salga', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(240_000);
  await vaciarEmulador();

  // --- Clínica: contratos y convenios ---
  const vc = await nuevaVentana(browser, testInfo), c = vc.page;
  await A.registrarClinica(c, 'listas-clinica@prueba.es');
  await A.configurarClinica(c);
  await c.evaluate(() => showScreen('crear-oferta'));
  await expect(c.locator('#co-contrato')).toBeVisible({ timeout: 20_000 });

  expect(await opciones(c, '#co-contrato')).toEqual([
    'Indefinido',
    'Fijo discontinuo',
    'Temporal por circunstancias de la producción',
    'Temporal por sustitución',
    'Formativo en alternancia',
    'Formativo para la práctica profesional',
    'Colaboración como autónomo (no es contrato laboral)',
  ]);

  // El convenio es texto libre con sugerencias: se puede escribir cualquiera
  await expect(c.locator('#co-convenio')).toHaveAttribute('list', 'co-convenios');
  expect((await opciones(c, '#co-convenios')).length).toBeGreaterThan(3);
  await c.fill('#co-convenio', 'Convenio de prueba que no está en la lista');
  await expect(c.locator('#co-convenio')).toHaveValue('Convenio de prueba que no está en la lista');

  // Una oferta guardada con un contrato antiguo no pierde su valor al editarla
  await c.evaluate(() => {
    const s = document.getElementById('co-contrato');
    s.value = ''; // simula el contrato viejo que ya no está en la lista
    conservarValor('co-contrato', 'Formativo / en prácticas');
    s.value = 'Formativo / en prácticas';
  });
  await expect(c.locator('#co-contrato')).toHaveValue('Formativo / en prácticas');

  await vc.context.close();

  // --- Profesional: titulaciones ---
  const vp = await nuevaVentana(browser, testInfo), p = vp.page;
  await A.registrarProfesional(p, 'listas-pro@prueba.es');
  for (let i = 0; i < 4; i++) await p.click('#bv-next');
  await expect(p.locator('#al-tit')).toBeVisible({ timeout: 20_000 });

  await expect(p.locator('#al-tit')).toHaveAttribute('list', 'al-titulaciones');
  const tit = await opciones(p, '#al-titulaciones');
  expect(tit).toContain('Técnico Superior en Higiene Bucodental');
  expect(tit).toContain('Técnico en Cuidados Auxiliares de Enfermería');
  expect(tit).toContain('Técnico Superior en Prótesis Dentales');
  expect(tit).toContain('Grado en Odontología');
  expect(tit).toContain('Sin titulación del sector');
  expect(tit.length).toBeGreaterThan(10);

  // y se puede escribir una que no salga
  await p.fill('#al-tit', 'Curso propio de la clínica');
  await expect(p.locator('#al-tit')).toHaveValue('Curso propio de la clínica');

  // «Prótesis Dentales» tiene que contar como protésico/a para las ofertas
  const prof = await p.evaluate(() => profesionesDe({ titulacion: 'Técnico Superior en Prótesis Dentales' }));
  expect(prof).toContain('Protésico/a dental');

  expect(p.erroresPagina).toEqual([]);
  await vp.context.close();
});
