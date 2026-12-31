// En la ficha de la oferta: un mapa de dónde está la clínica, y el botón que
// manda es «Solicitar». «Quiero conocer la clínica» antes era otro botón del
// mismo tamaño y le hacía sombra; ahora es un enlace de texto debajo.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const OFERTA = {
  titulo: 'Higienista dental', municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

test('La ficha de la oferta lleva mapa, y «Solicitar» es el botón que manda', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(300_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'mapa-clinica@prueba.es');
  await A.configurarClinica(c);
  await A.publicarOferta(c, OFERTA);

  await A.registrarProfesional(p, 'mapa-pro@prueba.es');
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

  // --- El mapa ---
  const mapa = p.locator('.mapa iframe').locator('visible=true').first();
  await expect(mapa).toBeVisible({ timeout: 20_000 });
  const src = await mapa.getAttribute('src');
  expect(src).toContain('openstreetmap.org');
  expect(src).toContain('marker=');
  // el recuadro del mapa está alrededor de Girona (41,98 N · 2,82 E)
  const marca = src.match(/marker=([-\d.]+),([-\d.]+)/);
  expect(Math.abs(Number(marca[1]) - 41.98)).toBeLessThan(0.2);
  expect(Math.abs(Number(marca[2]) - 2.82)).toBeLessThan(0.2);
  // no se carga hasta que bajas hasta él
  await expect(mapa).toHaveAttribute('loading', 'lazy');
  await expect(p.getByText('La dirección exacta te la da ella cuando quedéis').locator('visible=true').first()).toBeVisible();

  // --- Los dos botones ---
  const solicitar = p.getByRole('button', { name: 'Solicitar esta oferta' }).locator('visible=true').first();
  await expect(solicitar).toBeVisible();
  await expect(solicitar).toHaveClass(/btn-p/);

  const visita = p.locator('.cta-sec').locator('visible=true').first();
  await expect(visita).toContainText('conocerla antes');
  // ya no es un botón grande: es un enlace de texto, sin fondo y más estrecho
  await expect(visita).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const aS = await solicitar.boundingBox(), aV = await visita.boundingBox();
  expect(aS.height).toBeGreaterThan(aV.height + 8);
  expect(aV.y).toBeGreaterThan(aS.y);

  // y sigue llevando a pedir la visita
  await visita.click();
  await expect(p.locator('#modal h2').locator('visible=true').first()).toContainText('Conocer', { timeout: 10_000 });

  expect(p.erroresPagina).toEqual([]);
  await vp.context.close();
  await vc.context.close();
});
