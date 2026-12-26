/** Destaca na barra fixa a categoria que está na tela. */
function destacarCategoriaVisivel() {
  const barra = document.querySelector<HTMLElement>('[data-nav-categorias]');
  const secoes = document.querySelectorAll<HTMLElement>('[data-secao-categoria]');
  if (!barra || !secoes.length) return;

  const marcar = (id: string) => {
    barra.querySelectorAll<HTMLAnchorElement>('[data-nav-link]').forEach((a) => {
      const ativo = a.dataset.navLink === id;
      a.setAttribute('aria-current', ativo ? 'true' : 'false');
      if (ativo) {
        // Rola só a barra (não a página) para o chip ativo aparecer.
        const esquerda = a.offsetLeft - barra.offsetLeft - (barra.clientWidth - a.offsetWidth) / 2;
        barra.scrollTo({ left: esquerda, behavior: 'smooth' });
      }
    });
  };

  // Vale a última seção que já passou logo abaixo do menu, mesmo que ela seja curta e a próxima apareça na tela.
  const LINHA = 160;
  let atual = '';
  let agendado = false;
  const atualizar = () => {
    agendado = false;
    const id = [...secoes].filter((s) => s.getBoundingClientRect().top <= LINHA).at(-1)?.id;
    if (!id || id === atual) return;
    atual = id;
    marcar(id);
  };
  const agendar = () => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(atualizar);
  };
  addEventListener('scroll', agendar, { passive: true });
  addEventListener('resize', agendar);
  atualizar();
}

/** O mapa do Google só carrega quando a pessoa toca em "Ver no mapa". */
function mapaSobDemanda() {
  const botao = document.querySelector<HTMLButtonElement>('[data-carregar-mapa]');
  botao?.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.src = botao.dataset.carregarMapa!;
    iframe.title = 'Mapa com a localização do restaurante';
    iframe.className = 'absolute inset-0 size-full border-0';
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    botao.replaceWith(iframe);
  });
}

export function iniciarNavegacao() {
  destacarCategoriaVisivel();
  mapaSobDemanda();
}
