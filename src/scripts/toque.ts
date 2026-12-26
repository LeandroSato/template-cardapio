/**
 * Resposta visual ao toque. No celular o :active dura quase nada num toque rápido,
 * então a animação é disparada no clique e vai até o fim.
 */
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

/** "Pulo" curto para chamar o olho a um número que mudou. */
export function pulsar(el: Element | null) {
  if (!el || semMovimento.matches) return;
  el.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
}

/** Entrada de um controle que acabou de aparecer no lugar de outro. */
export function surgir(el: Element | null | undefined) {
  if (!el || semMovimento.matches) return;
  el.animate([{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], { duration: 200, easing: 'ease-out' });
}

export function iniciarToque() {
  // Um botão que some no mesmo toque (ex.: "Adicionar") não mostra isto; quem entra no lugar usa surgir().
  document.addEventListener(
    'click',
    (ev) => {
      const alvo = (ev.target as Element).closest<HTMLElement>('button, a[href]');
      if (!alvo || semMovimento.matches) return;
      // Botão largo encolhe menos, senão o movimento fica exagerado.
      const menor = alvo.offsetWidth > 200 ? 0.97 : 0.9;
      alvo.animate([{ scale: 1 }, { scale: menor }, { scale: 1.02 }, { scale: 1 }], {
        duration: 280,
        easing: 'ease-out',
        id: 'toque',
      });
    },
    true,
  );
}
