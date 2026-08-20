/* =========================================================
   Caderneta — script.js
   Implementa três APIs da plataforma Web:
   1) Web Storage API (localStorage) — guarda os lançamentos
   2) Canvas API                    — desenha o gráfico de despesas
   3) Notifications API             — alerta de orçamento
   Este arquivo é compartilhado por index.html e sobre.html;
   cada bloco só roda se os elementos daquela página existirem.
   ========================================================= */

const CHAVE_LANCAMENTOS = "caderneta:lancamentos";
const CHAVE_ORCAMENTO = "caderneta:orcamento";
const CHAVE_ALERTA_ENVIADO = "caderneta:alertaEnviado";

const CORES_CATEGORIA = ["#2F6F4E", "#A63D40", "#B8863B", "#445070", "#6B8F71", "#8B5E3C"];

/* ---------- 1) Web Storage API ---------- */

function obterLancamentos() {
  try {
    const dados = localStorage.getItem(CHAVE_LANCAMENTOS);
    return dados ? JSON.parse(dados) : [];
  } catch (erro) {
    console.warn("Não foi possível ler o localStorage:", erro);
    return [];
  }
}

function salvarLancamentos(lista) {
  try {
    localStorage.setItem(CHAVE_LANCAMENTOS, JSON.stringify(lista));
    return true;
  } catch (erro) {
    console.warn("Não foi possível salvar no localStorage:", erro);
    return false;
  }
}

function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function calcularSaldo(lista) {
  return lista.reduce((total, item) => {
    return item.tipo === "receita" ? total + item.valor : total - item.valor;
  }, 0);
}

function atualizarSaldoNaTela() {
  const elemento = document.getElementById("saldoAtual");
  if (!elemento) return;

  const lista = obterLancamentos();
  const saldo = calcularSaldo(lista);

  elemento.textContent = formatarMoeda(saldo);
  elemento.dataset.tipo = saldo > 0 ? "positivo" : saldo < 0 ? "negativo" : "neutro";
}

function renderizarTabela() {
  const corpo = document.getElementById("corpoLancamentos");
  const mensagemVazia = document.getElementById("mensagemVazia");
  if (!corpo) return;

  const lista = obterLancamentos();
  corpo.innerHTML = "";

  if (lista.length === 0) {
    if (mensagemVazia) mensagemVazia.style.display = "block";
    return;
  }
  if (mensagemVazia) mensagemVazia.style.display = "none";

  // mais recentes primeiro
  [...lista].reverse().forEach((item) => {
    const linha = document.createElement("tr");

    const classeTipo = item.tipo === "receita" ? "tipo-receita" : "tipo-despesa";
    const sinal = item.tipo === "receita" ? "+" : "−";

    linha.innerHTML = `
      <td>${item.data}</td>
      <td>${escaparHtml(item.descricao)}</td>
      <td>${escaparHtml(item.categoria)}</td>
      <td class="${classeTipo}">${item.tipo === "receita" ? "Receita" : "Despesa"}</td>
      <td class="valor ${classeTipo}">${sinal} ${formatarMoeda(item.valor)}</td>
      <td><button class="excluir" type="button" data-id="${item.id}" aria-label="Excluir lançamento ${escaparHtml(item.descricao)}">excluir</button></td>
    `;
    corpo.appendChild(linha);
  });
}

function escaparHtml(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

function adicionarLancamento(novoItem) {
  const lista = obterLancamentos();
  lista.push(novoItem);
  salvarLancamentos(lista);
}

function removerLancamento(id) {
  const lista = obterLancamentos().filter((item) => String(item.id) !== String(id));
  salvarLancamentos(lista);
}

/* ---------- 2) Canvas API ---------- */

function desenharGrafico() {
  const canvas = document.getElementById("graficoDespesas");
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const largura = canvas.width;
  const altura = canvas.height;

  ctx.clearRect(0, 0, largura, altura);

  const lista = obterLancamentos().filter((item) => item.tipo === "despesa");

  // agrupa por categoria
  const totaisPorCategoria = {};
  lista.forEach((item) => {
    totaisPorCategoria[item.categoria] = (totaisPorCategoria[item.categoria] || 0) + item.valor;
  });
  const categorias = Object.keys(totaisPorCategoria);

  const margemEsquerda = 60;
  const margemInferior = 46;
  const margemSuperior = 24;
  const margemDireita = 20;

  // eixo base
  ctx.strokeStyle = "#1B2A4A";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(margemEsquerda, altura - margemInferior);
  ctx.lineTo(largura - margemDireita, altura - margemInferior);
  ctx.stroke();

  if (categorias.length === 0) {
    ctx.fillStyle = "#445070";
    ctx.font = "16px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("Sem despesas lançadas ainda", largura / 2, altura / 2);
    return;
  }

  const valorMaximo = Math.max(...Object.values(totaisPorCategoria));
  const alturaUtil = altura - margemSuperior - margemInferior;
  const larguraUtil = largura - margemEsquerda - margemDireita;
  const larguraBarra = larguraUtil / categorias.length;

  categorias.forEach((categoria, indice) => {
    const valor = totaisPorCategoria[categoria];
    const alturaBarra = (valor / valorMaximo) * (alturaUtil - 30);
    const x = margemEsquerda + indice * larguraBarra + larguraBarra * 0.15;
    const larguraReal = larguraBarra * 0.7;
    const y = altura - margemInferior - alturaBarra;

    ctx.fillStyle = CORES_CATEGORIA[indice % CORES_CATEGORIA.length];
    ctx.fillRect(x, y, larguraReal, alturaBarra);

    // valor acima da barra
    ctx.fillStyle = "#1B2A4A";
    ctx.font = "12px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(formatarMoeda(valor), x + larguraReal / 2, y - 8);

    // rótulo da categoria abaixo do eixo
    ctx.font = "12px 'Source Sans 3', sans-serif";
    ctx.fillText(categoria, x + larguraReal / 2, altura - margemInferior + 18);
  });
}

/* ---------- 3) Notifications API ---------- */

function obterOrcamento() {
  const valor = parseFloat(localStorage.getItem(CHAVE_ORCAMENTO));
  return isNaN(valor) ? null : valor;
}

function definirStatusNotificacao(texto, estado) {
  const status = document.getElementById("statusNotificacao");
  if (!status) return;
  status.textContent = texto;
  if (estado) status.dataset.estado = estado;
}

function verificarOrcamento() {
  const orcamento = obterOrcamento();
  if (orcamento === null) return;

  const totalDespesas = obterLancamentos()
    .filter((item) => item.tipo === "despesa")
    .reduce((soma, item) => soma + item.valor, 0);

  if (totalDespesas > orcamento) {
    const jaEnviado = localStorage.getItem(CHAVE_ALERTA_ENVIADO) === "true";
    definirStatusNotificacao(
      `Atenção: suas despesas somam ${formatarMoeda(totalDespesas)}, acima do limite de ${formatarMoeda(orcamento)}.`,
      "alerta"
    );

    if (!jaEnviado && "Notification" in window && Notification.permission === "granted") {
      new Notification("Caderneta — orçamento estourado", {
        body: `Suas despesas somam ${formatarMoeda(totalDespesas)}, acima do limite de ${formatarMoeda(orcamento)}.`,
      });
      localStorage.setItem(CHAVE_ALERTA_ENVIADO, "true");
    }
  } else {
    localStorage.setItem(CHAVE_ALERTA_ENVIADO, "false");
  }
}

function configurarAlertaOrcamento() {
  const botao = document.getElementById("btnAtivarNotificacoes");
  const campoOrcamento = document.getElementById("orcamento");
  if (!botao || !campoOrcamento) return;

  const orcamentoSalvo = obterOrcamento();
  if (orcamentoSalvo !== null) campoOrcamento.value = orcamentoSalvo;

  if (!("Notification" in window)) {
    definirStatusNotificacao("Este navegador não oferece suporte à Notifications API.", "alerta");
    botao.disabled = true;
  } else if (Notification.permission === "granted") {
    definirStatusNotificacao("Notificações ativadas.", "ok");
  }

  campoOrcamento.addEventListener("change", () => {
    const valor = parseFloat(campoOrcamento.value);
    if (!isNaN(valor) && valor >= 0) {
      localStorage.setItem(CHAVE_ORCAMENTO, String(valor));
      localStorage.setItem(CHAVE_ALERTA_ENVIADO, "false");
      verificarOrcamento();
    }
  });

  botao.addEventListener("click", () => {
    if (!("Notification" in window)) return;

    Notification.requestPermission().then((permissao) => {
      if (permissao === "granted") {
        definirStatusNotificacao("Notificações ativadas.", "ok");
        verificarOrcamento();
      } else {
        definirStatusNotificacao("Permissão de notificação negada pelo navegador.", "alerta");
      }
    });
  });
}

/* ---------- Formulário de lançamento ---------- */

function configurarFormulario() {
  const formulario = document.getElementById("formLancamento");
  const corpoTabela = document.getElementById("corpoLancamentos");
  if (!formulario) return;

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();

    const descricao = document.getElementById("descricao").value.trim();
    const categoria = document.getElementById("categoria").value;
    const tipo = document.getElementById("tipo").value;
    const valor = parseFloat(document.getElementById("valor").value);

    if (!descricao || isNaN(valor) || valor <= 0) return;

    adicionarLancamento({
      id: Date.now(),
      descricao,
      categoria,
      tipo,
      valor,
      data: new Date().toLocaleDateString("pt-BR"),
    });

    formulario.reset();
    document.getElementById("descricao").focus();

    renderizarTabela();
    atualizarSaldoNaTela();
    desenharGrafico();
    verificarOrcamento();
  });

  if (corpoTabela) {
    corpoTabela.addEventListener("click", (evento) => {
      const botao = evento.target.closest("button.excluir");
      if (!botao) return;

      removerLancamento(botao.dataset.id);
      renderizarTabela();
      atualizarSaldoNaTela();
      desenharGrafico();
      verificarOrcamento();
    });
  }
}

/* ---------- Inicialização ---------- */

document.addEventListener("DOMContentLoaded", () => {
  renderizarTabela();
  atualizarSaldoNaTela();
  desenharGrafico();
  configurarFormulario();
  configurarAlertaOrcamento();
  verificarOrcamento();
});
