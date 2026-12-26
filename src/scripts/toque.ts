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

export function iniciarToque() {
  // Na captura: roda antes de o carrinho esconder ou trocar o botão.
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
