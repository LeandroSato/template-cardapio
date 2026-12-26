import { test, expect } from '@playwright/test';
import cardapio from '../../src/data/cardapio.json' with { type: 'json' };

const { restaurante, categorias } = cardapio;

test('a página abre sem erros e mostra o restaurante', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));

  const resposta = await page.goto('/');
  expect(resposta?.ok()).toBeTruthy();
  await expect(page).toHaveTitle(new RegExp(restaurante.nome));
  expect(erros, 'erros no console').toEqual([]);
});

test('todas as categorias do cardápio aparecem', async ({ page }) => {
  await page.goto('/');
  for (const c of categorias) {
    await expect(page.getByRole('heading', { name: c.nome }).first()).toBeVisible();
  }
});

test('existe o caminho para pedir no WhatsApp', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Pedir no WhatsApp').first()).toBeAttached();
});

test('não tem rolagem horizontal', async ({ page }) => {
  await page.goto('/');
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
});

test('mostra se está aberto e destaca o horário do dia', async ({ page }) => {
  await page.goto('/?dia=qua&hora=12:30');
  await expect(page.locator('[data-status-aberto]')).toContainText('Aberto até');
  await expect(page.locator('[data-horario~="qua"]').first()).toHaveClass(/font-bold/);
});

test('todo botão sem texto tem nome acessível', async ({ page }) => {
  await page.goto('/');
  const semNome = await page.$$eval('button', (botoes) =>
    botoes
      .filter((b) => !(b.textContent ?? '').trim() && !b.getAttribute('aria-label'))
      .map((b) => b.outerHTML.slice(0, 80)),
  );
  expect(semNome).toEqual([]);
});

test('Pedir no WhatsApp da capa e da barra abrem a comanda', async ({ page }) => {
  await page.goto('/');
  const gatilhos = page.locator('[data-abrir-comanda]');
  for (let i = 0; i < (await gatilhos.count()); i++) {
    const gatilho = gatilhos.nth(i);
    if (!(await gatilho.isVisible())) continue;
    await gatilho.click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  }
});

test('no desktop o cartão de endereço da capa aparece ao lado do prato do dia', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'só vale no desktop');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Horário e endereço' })).toBeVisible();
});

test('o único h1 é o nome do restaurante e o prato do dia é h2', async ({ page }) => {
  await page.goto('/?dia=qua&hora=12:30');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(restaurante.nome);
  const prato = await page.locator('[data-prato-hoje-nome]').innerText();
  await expect(page.getByRole('heading', { level: 2, name: prato })).toBeVisible();
});

test('o foco acompanha quem adiciona e tira itens do cardápio', async ({ page }) => {
  await page.goto('/');
  const controle = page.locator('[data-item]:not([data-dias]) [data-controle]').first();
  await controle.locator('[data-botao-adicionar]').click();
  await expect(page.locator(':focus')).toHaveAttribute('aria-label', /^Mais um /);
  await page.locator(':focus').click();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator(':focus')).toHaveAttribute('aria-label', /^Tirar um /);
  await page.locator(':focus').click();
  await page.locator(':focus').click();
  await expect(page.locator(':focus')).toHaveAttribute('data-botao-adicionar', '');
});

test('o foco fica na comanda ao mudar a quantidade', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-item]:not([data-dias]) [data-botao-adicionar]').first().click();
  await page.locator('[data-abrir-comanda]:visible').first().click();
  const mais = page.locator('[data-comanda-lista] [data-linha-mais]').first();
  await mais.click();
  await expect(page.locator(':focus')).toHaveAttribute('aria-label', /^Mais um /);
  await expect(page.locator('[data-comanda-lista] [data-linha-qtd]').first()).toHaveText('2');
});

test('a barra de pedido avisa o leitor de tela quando a comanda muda', async ({ page }) => {
  await page.goto('/');
  const aviso = page.locator('[data-barra-aviso]');
  await expect(aviso).toHaveAttribute('role', 'status');
  await page.locator('[data-item]:not([data-dias]) [data-botao-adicionar]').first().click();
  await expect(aviso).toContainText('1 item');
});

test('o botão Adicionar da capa diz qual é o prato', async ({ page }) => {
  await page.goto('/?dia=qua&hora=12:30');
  const prato = await page.locator('[data-prato-hoje-nome]').innerText();
  await expect(page.locator('[data-prato-hoje-botao]')).toHaveAttribute('aria-label', `Adicionar ${prato}`);
});

const animacoesDeToque = (seletor: string) => {
  const botao = document.querySelector<HTMLElement>(seletor)!;
  botao.click();
  return botao.getAnimations().filter((a) => a.id === 'toque').length;
};

test('tocar num botão anima o botão', async ({ page }) => {
  await page.goto('/?dia=qua&hora=12:30');
  expect(await page.evaluate(animacoesDeToque, '[data-prato-hoje-botao]')).toBe(1);
});

test('quem pede menos movimento não vê a animação de toque', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?dia=qua&hora=12:30');
  expect(await page.evaluate(animacoesDeToque, '[data-prato-hoje-botao]')).toBe(0);
});

test('no celular o nome do restaurante e o preço não se apertam', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só vale no celular');
  await page.goto('/?dia=qua&hora=12:30');
  const linhas = await page.locator('h1').evaluate((h) => h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight));
  expect(Math.round(linhas), 'linhas do nome').toBe(1);
  const item = page.locator('[data-item]').first();
  const nome = (await item.locator('h3').boundingBox())!;
  const preco = (await item.locator('h3 ~ p').boundingBox())!;
  expect(preco.y, 'preço abaixo do nome').toBeGreaterThanOrEqual(nome.y + nome.height - 1);
});

test('os botões + e − da comanda animam ao toque e continuam na tela', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-item]:not([data-dias]) [data-botao-adicionar]').first().click();
  await page.locator('[data-abrir-comanda]:visible').first().click();
  for (const seletor of ['[data-linha-mais]', '[data-linha-menos]']) {
    const resultado = await page.evaluate((s) => {
      const botao = document.querySelector<HTMLElement>(s)!;
      botao.click();
      return { naTela: botao.isConnected, animacoes: botao.getAnimations().filter((a) => a.id === 'toque').length };
    }, seletor);
    expect(resultado, seletor).toEqual({ naTela: true, animacoes: 1 });
  }
});

test('abrir a página com a comanda salva não anima o contador', async ({ page }) => {
  await page.goto('/');
  const controle = page.locator('[data-item]:not([data-dias]) [data-controle]').first();
  await controle.locator('[data-botao-adicionar]').click();
  await page.reload();
  const animacoes = await controle.locator('[data-stepper]').evaluate((e) => e.getAnimations().length);
  expect(animacoes).toBe(0);
});

test('os ids dos itens não se repetem', () => {
  const ids = categorias.flatMap((c) => c.itens.map((i) => i.id));
  expect(ids.filter((id, n) => ids.indexOf(id) !== n)).toEqual([]);
});

// Item sem foto é válido (mostra o desenho de prato); foto preenchida precisa existir e ser quadrada.
test('as fotos preenchidas carregam, são quadradas e têm pelo menos 400 px', async ({ page }) => {
  const urls = categorias.flatMap((c) => c.itens.map((i) => i.imagem)).filter(Boolean);
  await page.goto('/');
  await expect(page.locator('[data-item] img')).toHaveCount(urls.length);
  const ruins = await page.evaluate(async (lista) => {
    const conferidas = await Promise.all(
      lista.map(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode().catch(() => {});
        return { src, largura: img.naturalWidth, altura: img.naturalHeight };
      }),
    );
    return conferidas.filter((f) => f.largura < 400 || f.largura !== f.altura);
  }, urls);
  expect(ruins).toEqual([]);
});

test('o menu de categorias fica em uma linha só', async ({ page }) => {
  await page.goto('/');
  const alturas = await page
    .locator('[data-nav-categorias] a')
    .evaluateAll((links) => links.map((l) => Math.round(l.getBoundingClientRect().top)));
  expect(new Set(alturas).size).toBe(1);
});

for (const tela of [{ width: 1280, height: 1080 }, { width: 1920, height: 945 }, { width: 820, height: 1180 }]) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`o menu destaca o item clicado (${tela.width}x${tela.height}, movimento: ${reducedMotion})`, async ({ page }) => {
      await page.setViewportSize(tela);
      await page.emulateMedia({ reducedMotion });
      await page.goto('/');
      const rolagemParou = () =>
        page.evaluate(async () => {
          for (let antes = -1, iguais = 0; iguais < 10; ) {
            await new Promise(requestAnimationFrame);
            iguais = scrollY === antes ? iguais + 1 : 0;
            antes = scrollY;
          }
        });
      const links = page.locator('[data-nav-link]');
      for (let n = 0; n < (await links.count()); n++) {
        await links.nth(n).click();
        await rolagemParou();
        const id = (await links.nth(n).getAttribute('data-nav-link'))!;
        await expect(page.locator('[data-nav-link][aria-current="true"]')).toHaveAttribute('data-nav-link', id);
      }
      // Rolando à mão até o fim, vale o último item.
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.mouse.move(tela.width / 2, tela.height / 2);
      await page.mouse.wheel(0, 50_000);
      await expect(links.last()).toHaveAttribute('aria-current', 'true');
    });
  }
}
