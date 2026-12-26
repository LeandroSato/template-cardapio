import { cardapio, formatarPreco, type Dia, type Item } from '../lib/cardapio';
import { linkWhatsApp, montarMensagem, totalPedido, type LinhaPedido } from '../lib/whatsapp';
import { disponivelHoje } from './hoje';
import { pulsar, surgir } from './toque';

const CHAVE = `comanda:${cardapio.restaurante.slug}`;
const itens = new Map<string, Item>(cardapio.categorias.flatMap((c) => c.itens).map((i) => [i.id, i]));

/** id do item → quantidade */
let comanda = new Map<string, number>();

function carregar(dia: Dia) {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, number>;
    for (const [id, qtd] of Object.entries(salvo)) {
      if (itens.has(id) && qtd > 0 && disponivelHoje(id, dia)) comanda.set(id, Math.floor(qtd));
    }
  } catch {
    comanda = new Map();
  }
}

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(comanda)));
  } catch {
    /* modo anônimo ou armazenamento cheio: a comanda vale só nesta visita */
  }
}

function linhas(): LinhaPedido[] {
  return [...comanda].map(([id, quantidade]) => {
    const item = itens.get(id)!;
    return { nome: item.nome, preco: item.preco, quantidade };
  });
}

function mudar(id: string, delta: number) {
  if (!itens.has(id)) return;
  const nova = (comanda.get(id) ?? 0) + delta;
  if (nova <= 0) comanda.delete(id);
  else comanda.set(id, Math.min(nova, 99));
  salvar();
  desenhar();
}

let jaIniciou = false;

const pluralItens = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`;

function desenhar() {
  const qtdTotal = [...comanda.values()].reduce((s, q) => s + q, 0);
  const total = formatarPreco(totalPedido(linhas()));

  // Controles de cada prato no cardápio
  document.querySelectorAll<HTMLElement>('[data-controle]').forEach((el) => {
    const qtd = comanda.get(el.dataset.controle!) ?? 0;
    const adicionar = el.querySelector('[data-botao-adicionar]');
    const stepper = el.querySelector<HTMLElement>('[data-stepper]');
    const trocou = jaIniciou && adicionar?.classList.contains('hidden') !== qtd > 0;
    adicionar?.classList.toggle('hidden', qtd > 0);
    stepper?.classList.toggle('hidden', qtd === 0);
    stepper?.classList.toggle('flex', qtd > 0);
    if (trocou) surgir(qtd > 0 ? stepper : adicionar);
    const num = el.querySelector('[data-qtd]');
    if (num && num.textContent !== String(qtd)) {
      num.textContent = String(qtd);
      if (jaIniciou) pulsar(num);
    }
  });

  // Botão do prato do dia na capa
  const botaoCapa = document.querySelector<HTMLButtonElement>('[data-prato-hoje-botao]');
  if (botaoCapa) {
    const qtd = comanda.get(botaoCapa.dataset.adicionar ?? '') ?? 0;
    botaoCapa.textContent = qtd > 0 ? `+ Mais um (${qtd})` : 'Adicionar';
    // O texto visível não diz qual é o prato; o nome acessível diz.
    const nome = itens.get(botaoCapa.dataset.adicionar ?? '')?.nome;
    if (nome) botaoCapa.setAttribute('aria-label', `${qtd > 0 ? 'Mais um' : 'Adicionar'} ${nome}`);
  }

  // Barra fixa
  const barraTexto = document.querySelector('[data-barra-texto]');
  const barraTotal = document.querySelector<HTMLElement>('[data-barra-total]');
  if (barraTexto) barraTexto.textContent = qtdTotal > 0 ? `Ver comanda · ${pluralItens(qtdTotal)}` : 'Pedir no WhatsApp';
  if (barraTotal) {
    barraTotal.hidden = qtdTotal === 0;
    if (jaIniciou && barraTotal.textContent !== total) pulsar(barraTotal);
    barraTotal.textContent = total;
  }
  // Leitor de tela: avisa a mudança da comanda (não no primeiro desenho, para não falar ao abrir a página).
  const aviso = document.querySelector('[data-barra-aviso]');
  if (aviso && jaIniciou) aviso.textContent = qtdTotal > 0 ? `Comanda: ${pluralItens(qtdTotal)}, total ${total}` : 'Comanda vazia';

  // Comanda aberta
  const lista = document.querySelector<HTMLElement>('[data-comanda-lista]');
  const modelo = document.querySelector<HTMLTemplateElement>('[data-modelo-linha]');
  if (lista && modelo) {
    // Atualiza as linhas no lugar: recriá-las descartaria o botão tocado no meio da animação.
    const linhasNaTela = new Map([...lista.querySelectorAll<HTMLElement>('[data-linha]')].map((li) => [li.dataset.linha!, li]));
    for (const [id, li] of linhasNaTela) if (!comanda.has(id)) li.remove();
    for (const [id, qtd] of comanda) {
      const item = itens.get(id)!;
      let li = linhasNaTela.get(id);
      if (!li) {
        li = modelo.content.firstElementChild!.cloneNode(true) as HTMLElement;
        li.dataset.linha = id;
        li.querySelector('[data-linha-nome]')!.textContent = item.nome;
        const menos = li.querySelector<HTMLButtonElement>('[data-linha-menos]')!;
        const mais = li.querySelector<HTMLButtonElement>('[data-linha-mais]')!;
        menos.dataset.remover = id;
        mais.dataset.adicionar = id;
        menos.setAttribute('aria-label', `Tirar um ${item.nome}`);
        mais.setAttribute('aria-label', `Mais um ${item.nome}`);
        lista.append(li);
      }
      li.querySelector('[data-linha-subtotal]')!.textContent =
        `${qtd} × ${formatarPreco(item.preco)} = ${formatarPreco(item.preco * qtd)}`;
      const num = li.querySelector('[data-linha-qtd]')!;
      if (num.textContent !== String(qtd)) {
        const mudou = !!num.textContent?.trim();
        num.textContent = String(qtd);
        if (mudou) pulsar(num);
      }
    }
  }
  const vazia = qtdTotal === 0;
  document.querySelector<HTMLElement>('[data-comanda-vazia]')!.hidden = !vazia;
  document.querySelector<HTMLElement>('[data-comanda-totalbloco]')!.hidden = vazia;
  document.querySelector<HTMLElement>('[data-limpar-comanda]')!.hidden = vazia;
  document.querySelector<HTMLButtonElement>('[data-comanda-enviar]')!.disabled = vazia;
  const totalEl = document.querySelector('[data-comanda-total]');
  if (totalEl && totalEl.textContent !== total) {
    if (jaIniciou) pulsar(totalEl);
    totalEl.textContent = total;
  }
}

/**
 * Ao tocar em + ou −, o botão pode sumir (o "Adicionar" vira contador, a linha da comanda é refeita).
 * Sem isto o foco do teclado cai no <body>; aqui ele vai para o botão equivalente.
 */
function manterFoco(alvo: HTMLElement, id: string, acao: 'adicionar' | 'remover') {
  if (alvo.isConnected && alvo.offsetParent !== null) return;
  const chave = CSS.escape(id);
  const lista = alvo.closest('[data-comanda-lista]') ?? (alvo.isConnected ? null : document.querySelector('[data-comanda-lista]'));
  let novo: HTMLElement | null = null;
  if (lista) {
    novo =
      lista.querySelector<HTMLElement>(`[data-${acao}="${chave}"]`) ??
      lista.querySelector<HTMLElement>('button') ??
      document.querySelector<HTMLElement>('[data-fechar-comanda]');
  } else {
    const controle = document.querySelector(`[data-controle="${chave}"]`);
    novo = controle?.querySelector<HTMLElement>(
      (comanda.get(id) ?? 0) > 0 ? '[data-stepper] [data-adicionar]' : '[data-botao-adicionar]',
    ) ?? null;
  }
  novo?.focus();
}

function enviar(form: HTMLFormElement) {
  const nome = (form.elements.namedItem('nome') as HTMLInputElement | null)?.value ?? '';
  const observacao = (form.elements.namedItem('observacao') as HTMLTextAreaElement | null)?.value ?? '';
  const erro = form.querySelector<HTMLElement>('[data-erro-nome]');

  if (cardapio.pedido.pedirNome && !nome.trim()) {
    erro?.classList.remove('hidden');
    const campo = form.elements.namedItem('nome') as HTMLInputElement;
    campo.setAttribute('aria-invalid', 'true');
    campo.focus();
    return;
  }
  erro?.classList.add('hidden');

  const mensagem = montarMensagem({
    restaurante: cardapio.restaurante.nome,
    linhas: linhas(),
    nomeCliente: nome,
    observacao,
    rodape: cardapio.pedido.rodapeMensagem,
  });
  window.location.href = linkWhatsApp(cardapio.contato.whatsapp, mensagem);
}

export function iniciarCarrinho(dia: Dia) {
  carregar(dia);

  const dialogo = document.querySelector<HTMLDialogElement>('[data-comanda]')!;
  const form = document.querySelector<HTMLFormElement>('[data-comanda-form]')!;

  const data = document.querySelector('[data-comanda-data]');
  if (data) data.textContent = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  // Um único ouvinte para todos os botões + e −, inclusive os criados depois.
  document.addEventListener('click', (ev) => {
    const alvo = (ev.target as HTMLElement).closest<HTMLElement>('[data-adicionar], [data-remover]');
    if (!alvo || (alvo as HTMLButtonElement).disabled) return;
    const id = alvo.dataset.adicionar ?? alvo.dataset.remover!;
    const acao = alvo.dataset.adicionar ? 'adicionar' : 'remover';
    mudar(id, acao === 'adicionar' ? +1 : -1);
    manterFoco(alvo, id, acao);
  });

  document.querySelectorAll('[data-abrir-comanda]').forEach((b) => b.addEventListener('click', () => dialogo.showModal()));
  document.querySelector('[data-fechar-comanda]')?.addEventListener('click', () => dialogo.close());
  // Toque fora da comanda fecha.
  dialogo.addEventListener('click', (ev) => {
    if (ev.target === dialogo) dialogo.close();
  });

  document.querySelector('[data-limpar-comanda]')?.addEventListener('click', () => {
    comanda.clear();
    salvar();
    desenhar();
  });

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    enviar(form);
  });
  form.querySelector('[name="nome"]')?.addEventListener('input', (ev) => {
    const campo = ev.target as HTMLInputElement;
    if (campo.value.trim()) {
      campo.removeAttribute('aria-invalid');
      form.querySelector('[data-erro-nome]')?.classList.add('hidden');
    }
  });

  desenhar();
  jaIniciou = true;
}
