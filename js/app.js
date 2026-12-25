(function () {
  const T = globalThis.TATU_LADO_TABELAS;
  const L = globalThis.TatuLado;
  const $ = function (id) { return document.getElementById(id); };
  const form = $("form-venda");
  let escolhido = "2033";
  let ultimo = null;

  function reais(n) { return L.reais(n); }

  function opção(select, valor, texto) {
    const item = document.createElement("option");
    item.value = valor;
    item.textContent = texto;
    select.appendChild(item);
  }

  T.classes.forEach(function (c) {
    const reducao = c.reducaoCbs !== "0" ? " · redução " + c.reducaoCbs.replace(".", ",") + "%" : "";
    const fora = c.temConta ? reducao : " · esta venda não é calculada";
    opção($("classe"), c.codigo, c.codigo + " · " + c.descricao + fora);
  });
  $("classe").value = "000001";

  opção($("seletivo"), "", "Sem Imposto Seletivo");
  T.seletivo.forEach(function (s) {
    const taxa = s.aliquota ? " · " + s.aliquota.replace(".", ",") + "%" : "";
    const fora = s.motivo ? " · ainda sem conta" : taxa;
    opção($("seletivo"), s.id, s.nome + fora);
  });

  $("busca-classe").addEventListener("input", function () {
    const q = semAcento($("busca-classe").value);
    Array.from($("classe").options).forEach(function (item) {
      item.hidden = q.length > 0 && semAcento(item.textContent).indexOf(q) < 0;
    });
  });

  function semAcento(texto) {
    return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function estado(uf) {
    return T.estados.find(function (item) { return item.uf === uf; });
  }

  function nomeUf(uf) {
    const item = estado(uf);
    return item ? item.nome : uf;
  }

  const ANEXOS = {
    mercadoria: [["I", "I, comércio"], ["II", "II, indústria"]],
    servico: [["III", "III, serviços"], ["IV", "IV, sem a CPP"], ["V", "V, serviços técnicos"]]
  };

  function anexos() {
    const lista = ANEXOS[form.tipo.value === "servico" ? "servico" : "mercadoria"];
    const sel = $("anexo");
    const atual = sel.value;
    const iguais = lista.map(function (par) { return par[0]; }).join(",") === Array.prototype.map.call(sel.options, function (o) { return o.value; }).join(",");
    if (!iguais) {
      limpar(sel);
      lista.forEach(function (par) { opção(sel, par[0], par[1]); });
      if (lista.some(function (par) { return par[0] === atual; })) sel.value = atual;
    }
  }

  function modo() {
    const simples = $("vendedor").value === "simples";
    document.querySelectorAll(".so-regular").forEach(function (el) { el.hidden = simples; });
    $("bloco-simples").hidden = !simples;
    anexos();
    if (simples) {
      $("nota-fcp").textContent = "";
      $("nota-rota").textContent = "";
      $("nota-simples").textContent = $("anexo").value === "V"
        ? "O imposto sai do DAS. Se a folha chega a 28% da receita, use o Anexo III. O MEI fica de fora."
        : "O imposto desta venda sai do DAS. Não há DIFAL. O MEI fica de fora.";
      return;
    }
    $("nota-simples").textContent = "";
    const servico = form.tipo.value === "servico";
    const comIss = servico && form.imposto.value === "iss";
    $("bloco-imposto").hidden = !servico;
    $("campo-iss").hidden = !comIss;
    $("campo-icms").hidden = comIss;
    const fabrica = !servico && $("papel").value === "fabrica";
    $("campo-ipi").hidden = !fabrica && $("papel").value !== "importa" || servico;
    $("campo-seletivo").hidden = !fabrica;
    const empresa = $("comprador").value === "lucroReal" || $("comprador").value === "lucroPresumido";
    $("campo-revende").hidden = !empresa;
    notaFcp();
    notaRota();
  }

  function aplicarDestino() {
    const item = estado($("destino").value);
    if (!item) return;
    $("icms").value = item.icms.replace(".", ",");
    $("fcp").value = item.fcp === "0" ? "" : item.fcp.replace(".", ",");
    notaFcp();
    notaRota();
  }

  function notaFcp() {
    const fcp = ($("fcp").value || "").trim();
    $("nota-fcp").textContent = fcp && fcp !== "0"
      ? "O destino soma o fundo de combate à pobreza de " + fcp.replace(".", ",") + "%."
      : "";
  }

  function notaRota() {
    const origem = $("origem").value;
    const destinoUf = $("destino").value;
    if (form.tipo.value !== "mercadoria" || origem === destinoUf) {
      $("nota-rota").textContent = form.tipo.value === "servico" && form.imposto.value === "icms"
        ? "No serviço, vale a alíquota de ICMS que você informar. O DIFAL fica de fora."
        : "";
      return;
    }
    const com7 = T.origemCom7;
    let taxa = "12";
    if ($("importado").checked) taxa = "4";
    else if (com7.indexOf(origem) >= 0 && com7.indexOf(destinoUf) < 0) taxa = "7";
    $("nota-rota").textContent = "De " + nomeUf(origem) + " para " + nomeUf(destinoUf) + ", o ICMS de origem é " + taxa + "%. O DIFAL usa o ICMS interno do destino, salvo se quem compra for empresa e revender.";
  }

  ["tipo", "imposto"].forEach(function (nome) {
    form.elements[nome].forEach(function (campo) {
      campo.addEventListener("change", modo);
    });
  });
  $("destino").addEventListener("change", aplicarDestino);
  $("origem").addEventListener("change", notaRota);
  $("papel").addEventListener("change", modo);
  $("comprador").addEventListener("change", modo);
  $("vendedor").addEventListener("change", modo);
  $("anexo").addEventListener("change", modo);
  $("importado").addEventListener("change", notaRota);
  $("fcp").addEventListener("input", notaFcp);

  const presets = [
    { nome: "Mercadoria em São Paulo", tipo: "mercadoria", valor: "1000", vendedor: "lucroReal", comprador: "consumidorFinal", origem: "SP", destino: "SP", icms: "18", iss: "5", classe: "000001", pis: "normal", papel: "revende" },
    { nome: "São Paulo para a Bahia", tipo: "mercadoria", valor: "500", vendedor: "lucroReal", comprador: "consumidorFinal", origem: "SP", destino: "BA", icms: "20,5", iss: "5", classe: "000001", pis: "normal", papel: "revende" },
    { nome: "Serviço com ISS", tipo: "servico", imposto: "iss", valor: "1000", vendedor: "lucroPresumido", comprador: "consumidorFinal", origem: "SP", destino: "SP", icms: "18", iss: "5", classe: "000001", pis: "normal" },
    { nome: "Escola", tipo: "servico", imposto: "iss", valor: "1000", vendedor: "lucroPresumido", comprador: "consumidorFinal", origem: "SP", destino: "SP", icms: "18", iss: "5", classe: "200028", pis: "normal" },
    { nome: "Advocacia", tipo: "servico", imposto: "iss", valor: "1000", vendedor: "lucroPresumido", comprador: "consumidorFinal", origem: "SP", destino: "SP", icms: "18", iss: "5", classe: "200052", pis: "normal" },
    { nome: "Cesta básica", tipo: "mercadoria", valor: "100", vendedor: "lucroReal", comprador: "consumidorFinal", origem: "SP", destino: "SP", icms: "7", iss: "5", classe: "200003", pis: "zero", papel: "revende" },
    { nome: "Cerveja de fábrica", tipo: "mercadoria", valor: "200", vendedor: "lucroReal", comprador: "lucroReal", origem: "SP", destino: "SP", icms: "20", iss: "5", classe: "000001", pis: "normal", papel: "fabrica", ipi: "3,9", seletivo: "cerveja", revende: true },
    { nome: "Comércio no Simples", tipo: "mercadoria", valor: "1000", vendedor: "simples", anexo: "I", receita12: "600000", comprador: "consumidorFinal", origem: "SP", destino: "SP", icms: "18", iss: "5", classe: "000001", pis: "normal", papel: "revende" }
  ];

  const caixaPresets = $("presets");
  presets.forEach(function (p) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = p.nome;
    botao.addEventListener("click", function () { aplicarPreset(p); });
    caixaPresets.appendChild(botao);
  });

  function aplicarPreset(p) {
    form.tipo.value = p.tipo;
    form.imposto.value = p.imposto || "iss";
    $("valor").value = p.valor;
    $("vendedor").value = p.vendedor;
    $("comprador").value = p.comprador;
    $("origem").value = p.origem;
    $("destino").value = p.destino;
    $("icms").value = p.icms;
    $("iss").value = p.iss;
    $("classe").value = p.classe;
    $("pis").value = p.pis;
    $("papel").value = p.papel || "revende";
    $("ipi").value = p.ipi || "";
    $("seletivo").value = p.seletivo || "";
    $("revende").checked = !!p.revende;
    $("frete").value = "";
    $("desconto").value = "";
    $("reducao").value = "";
    const item = estado(p.destino);
    $("fcp").value = item && item.fcp !== "0" ? item.fcp.replace(".", ",") : "";
    $("receita12").value = p.receita12 || $("receita12").value || "600000";
    modo();
    if (p.anexo) $("anexo").value = p.anexo;
    calcular(true);
  }

  function entrada() {
    return {
      tipo: form.tipo.value,
      semIss: form.tipo.value === "servico" && form.imposto.value === "icms" ? "icms" : null,
      valor: $("valor").value,
      frete: $("frete").value,
      desconto: $("desconto").value,
      vendedor: $("vendedor").value,
      comprador: $("comprador").value,
      compradorRevende: $("revende").checked,
      origem: $("origem").value,
      destino: $("destino").value,
      classificacao: $("classe").value,
      pisCofins: $("pis").value,
      icms: $("icms").value,
      iss: $("iss").value,
      fcp: $("fcp").value,
      ipi: $("ipi").value,
      reducaoBase: $("reducao").value,
      papel: $("papel").value,
      importado: $("importado").checked,
      seletivo: $("seletivo").value,
      cenario: $("cenario").value,
      segurar: form.preco.value === "segurar",
      anexo: $("anexo").value,
      receita12: $("receita12").value
    };
  }

  function limpar(no) {
    while (no.firstChild) no.removeChild(no.firstChild);
  }

  function celula(linha, texto, cabeca) {
    const td = document.createElement(cabeca ? "th" : "td");
    td.textContent = texto;
    linha.appendChild(td);
    return td;
  }

  function diferenca(de, para) {
    const d = para - de;
    if (d === 0n) return "igual a hoje";
    return (d < 0n ? "− " : "+ ") + "R$ " + reais(d < 0n ? -d : d);
  }

  function frase(r, segurar) {
    if (r.semConta) return r.semConta;
    if (r.simples && r.periodos.every(function (p) { return p.precoFinal === r.hoje.precoFinal; })) {
      return "O preço fica em R$ " + reais(r.hoje.precoFinal) + " até 2033. O que muda é a divisão do DAS.";
    }
    const marco = r.periodos.find(function (p) { return p.id === "2027-03"; });
    const fim = r.periodos.find(function (p) { return p.id === "2033"; });
    if (segurar) {
      return "Segurando o preço em R$ " + reais(r.hoje.precoFinal) + ", sobram R$ " + reais(marco.precoLiquido) + " em março de 2027, e não R$ " + reais(r.hoje.precoLiquido) + ". Em 2033, R$ " + reais(fim.precoLiquido) + ".";
    }
    const abertura = marco.precoFinal === r.hoje.precoFinal
      ? "O preço não muda em março de 2027."
      : "O preço vai de R$ " + reais(r.hoje.precoFinal) + " para R$ " + reais(marco.precoFinal) + " em março de 2027.";
    const lado = fim.precoFinal === r.hoje.precoFinal
      ? "fica igual ao de hoje"
      : fim.precoFinal < r.hoje.precoFinal
        ? "fica R$ " + reais(r.hoje.precoFinal - fim.precoFinal) + " menor"
        : "fica R$ " + reais(fim.precoFinal - r.hoje.precoFinal) + " maior";
    const proj = fim.situacao === "projeção" ? " A alíquota de 2033 é projeção." : "";
    return abertura + " Em 2033, R$ " + reais(fim.precoFinal) + ": " + lado + "." + proj;
  }

  function desenhar(r) {
    ultimo = r;
    const painel = $("resultado");
    painel.hidden = false;
    $("detalhe").hidden = !!r.semConta;
    $("frase").textContent = frase(r, form.preco.value === "segurar");
    const avisos = $("avisos");
    limpar(avisos);
    if (r.classe) {
      const p = document.createElement("p");
      p.className = "miudo";
      p.textContent = r.classe.codigo + " · " + r.classe.descricao + " · " + r.classe.artigo;
      avisos.appendChild(p);
    }
    (r.avisos || []).forEach(function (texto) {
      const p = document.createElement("p");
      p.className = "aviso";
      p.textContent = texto;
      avisos.appendChild(p);
    });

    const regua = $("regua");
    limpar(regua);
    const serie = [r.hoje].concat(r.periodos);
    if (!serie.some(function (p) { return p.id === escolhido; })) escolhido = serie[serie.length - 1].id;
    const segurar = form.preco.value === "segurar";
    const teto = serie.reduce(function (max, p) {
      const n = segurar ? p.precoLiquido : p.precoFinal;
      return n > max ? n : max;
    }, 1n);
    serie.forEach(function (p) {
      const mostrado = segurar ? p.precoLiquido : p.precoFinal;
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "ano" + (p.id === "hoje" ? " hoje" : "") + (p.teste ? " teste" : "") + (p.situacao === "projeção" ? " projecao" : "") + (p.id === escolhido ? " escolhido" : "");
      botao.setAttribute("aria-pressed", p.id === escolhido ? "true" : "false");
      const quando = document.createElement("span");
      quando.className = "quando";
      quando.textContent = p.nome;
      const valor = document.createElement("span");
      valor.className = "valor";
      valor.textContent = "R$ " + reais(mostrado);
      const delta = document.createElement("span");
      delta.className = "delta";
      delta.textContent = p.id === "hoje"
        ? (segurar ? "líquido de hoje" : "preço de hoje")
        : diferenca(segurar ? r.hoje.precoLiquido : r.hoje.precoFinal, mostrado);
      const trilho = document.createElement("span");
      trilho.className = "trilho";
      const barra = document.createElement("span");
      barra.className = "barra-ano";
      const altura = Number(mostrado * 100n / teto);
      barra.style.height = Math.max(12, altura) + "%";
      trilho.appendChild(barra);
      botao.appendChild(quando);
      botao.appendChild(valor);
      botao.appendChild(trilho);
      botao.appendChild(delta);
      botao.addEventListener("click", function () {
        escolhido = p.id;
        desenhar(r);
      });
      regua.appendChild(botao);
    });

    const tabela = $("tabela");
    limpar(tabela);
    if (r.semConta) {
      $("memoria").hidden = true;
      return;
    }
    const linhas = [
      ["IRPJ", "irpj"],
      ["CSLL", "csll"],
      ["CPP", "cpp"],
      ["ICMS", "icms"],
      ["DIFAL do destino", "difal"],
      ["Fundo de combate à pobreza", "fcp"],
      ["ISS", "iss"],
      ["PIS e Cofins", "pisCofins"],
      ["IPI", "ipi"],
      ["Imposto Seletivo", "seletivo"],
      ["CBS", "cbs"],
      ["IBS", "ibs"]
    ];
    const cabeca = document.createElement("tr");
    celula(cabeca, "", true);
    serie.forEach(function (p) {
      const th = celula(cabeca, p.nome, true);
      if (p.id === escolhido) th.className = "escolhido";
    });
    tabela.appendChild(cabeca);

    function valorLinha(p, chave) {
      if (chave === "pisCofins") return p.pis + p.cofins;
      return p[chave];
    }
    linhas.forEach(function (par) {
      const algum = serie.some(function (p) { return valorLinha(p, par[1]) !== 0n; });
      if (!algum) return;
      const tr = document.createElement("tr");
      celula(tr, par[0]);
      serie.forEach(function (p) {
        const n = valorLinha(p, par[1]);
        const td = celula(tr, n === 0n ? "—" : reais(n));
        if (p.id === escolhido) td.className = "escolhido";
      });
      tabela.appendChild(tr);
    });
    if (serie.some(function (p) { return (p.testeCbs || 0n) + (p.testeIbs || 0n) !== 0n; })) {
      const tr = document.createElement("tr");
      celula(tr, "CBS e IBS de teste, fora do preço");
      serie.forEach(function (p) {
        const n = (p.testeCbs || 0n) + (p.testeIbs || 0n);
        const td = celula(tr, n === 0n ? "—" : reais(n));
        if (p.id === escolhido) td.className = "escolhido";
      });
      tabela.appendChild(tr);
    }
    const liquido = document.createElement("tr");
    celula(liquido, "Preço líquido");
    const final = document.createElement("tr");
    final.className = "total";
    celula(final, "Preço final");
    const sit = document.createElement("tr");
    celula(sit, "Situação");
    serie.forEach(function (p) {
      const a = celula(liquido, reais(p.precoLiquido));
      const b = celula(final, reais(p.precoFinal));
      const c = celula(sit, p.situacao);
      if (p.id === escolhido) {
        a.className = "escolhido";
        b.className = "escolhido";
        c.className = "escolhido";
      }
    });
    tabela.appendChild(liquido);
    tabela.appendChild(final);
    tabela.appendChild(sit);

    const periodo = serie.find(function (p) { return p.id === escolhido; }) || serie[0];
    $("memoria").hidden = false;
    $("titulo-memoria").textContent = "Conta de " + periodo.nome;
    $("selo").textContent = periodo.situacao;
    const lista = $("lista-memoria");
    limpar(lista);
    periodo.memoria.forEach(function (linha) {
      const li = document.createElement("li");
      li.textContent = linha;
      lista.appendChild(li);
    });
    if (periodo.sobra && periodo.sobra !== 0n) {
      const li = document.createElement("li");
      li.textContent = "Fica R$ " + reais(periodo.sobra < 0n ? -periodo.sobra : periodo.sobra) + " fora do preço de hoje. Nenhum preço líquido fecha exatamente.";
      lista.appendChild(li);
    }
  }

  function calcular(rolar) {
    $("erro").textContent = "";
    try {
      const r = L.comparar(entrada());
      desenhar(r);
      if (rolar && window.matchMedia("(max-width: 860px)").matches) {
        $("resultado").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } catch (e) {
      $("erro").textContent = e.message || "Não consegui calcular esta venda.";
    }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    calcular(true);
  });
  form.addEventListener("change", function () {
    modo();
    calcular(false);
  });
  modo();
  calcular(false);
})();
