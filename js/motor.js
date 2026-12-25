/* Compara o preço de uma venda hoje e em cada ano da reforma.
   Mesmo caminho do motor em C#: preço líquido de hoje, CBS e IBS por fora,
   ICMS e ISS por dentro, arredondamento bancário. Base V0074. */
(function (root, factory) {
  const api = factory(root.TatuDecimal || require("./decimal.js"), root.TATU_LADO_TABELAS || require("./tabelas.js"));
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TatuLado = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (D, T) {
  const OFICIAL = 0, INFORMADO = 1, DISPUTA = 3, PROJECAO = 4;
  const NOME_SIT = ["oficial", "informado", "interpretação", "em disputa", "projeção"];
  const PERIODOS = [
    { id: "2026", nome: "2026", teste: true, ano: 2026 },
    { id: "2027-01", nome: "jan–fev/2027", teste: true, ano: 2027 },
    { id: "2027-03", nome: "mar–dez/2027", teste: false, ano: 2027 },
    { id: "2028", nome: "2028", teste: false, ano: 2028 },
    { id: "2029", nome: "2029", teste: false, ano: 2029 },
    { id: "2030", nome: "2030", teste: false, ano: 2030 },
    { id: "2031", nome: "2031", teste: false, ano: 2031 },
    { id: "2032", nome: "2032", teste: false, ano: 2032 },
    { id: "2033", nome: "2033", teste: false, ano: 2033 }
  ];

  function n(valor, nome) {
    const texto = valor == null || valor === "" ? "0" : String(valor).trim();
    try {
      return D.parse(texto);
    } catch (e) {
      throw new Error(nome + " não é um número.");
    }
  }

  function br(texto) {
    let s = String(texto == null ? "" : texto).trim();
    if (!s) return "0";
    if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", ".");
    return s;
  }

  function classeDe(codigo) {
    const c = T.classes.find(function (item) { return item.codigo === codigo; });
    if (!c) throw new Error("Classificação desconhecida: " + codigo + ".");
    return c;
  }

  function interestadual(op) {
    if (op.importado) return D.parse(T.interestadual.importado);
    const origem7 = T.origemCom7.indexOf(op.origem) >= 0;
    const destinoCheio = T.destinoSem7.indexOf(op.destino) >= 0;
    return D.parse(origem7 && !destinoCheio ? T.interestadual.reduzida : T.interestadual.geral);
  }

  function pisCofins(op) {
    let modo = op.pisCofins || "normal";
    if (modo === "normal") modo = op.vendedor === "lucroReal" ? "real" : "presumido";
    const par = T.pis[modo];
    if (!par) throw new Error("PIS e Cofins desconhecidos.");
    return { pis: D.parse(par[0]), cofins: D.parse(par[1]), modo: modo };
  }

  function efetiva(aliquota, reducao, redutor) {
    const um = D.parse("1");
    return D.aliquota(D.mul(D.mul(aliquota, D.sub(um, D.fracao(reducao))), D.sub(um, D.fracao(redutor))));
  }

  function cobrar(base, aliquota) {
    return D.dinheiro(D.mul(base, D.fracao(aliquota)));
  }

  function vazia() {
    return {
      irpj: 0n, csll: 0n, cpp: 0n,
      icms: 0n, difal: 0n, fcp: 0n, iss: 0n, pis: 0n, cofins: 0n, ipi: 0n,
      cbs: 0n, ibsEstado: 0n, ibsMunicipio: 0n, seletivo: 0n,
      testeCbs: 0n, testeIbs: 0n
    };
  }

  function fechar(id, nome, teste, sit, liquido, final, tributos, memoria, sobra) {
    const t = tributos;
    const ibs = D.add(D.add(t.ibsEstado, t.ibsMunicipio), 0n);
    return {
      id: id,
      nome: nome,
      teste: teste,
      situacao: NOME_SIT[sit],
      precoLiquido: liquido,
      precoFinal: final,
      irpj: t.irpj,
      csll: t.csll,
      cpp: t.cpp,
      icms: t.icms,
      difal: t.difal,
      fcp: t.fcp,
      iss: t.iss,
      pis: t.pis,
      cofins: t.cofins,
      ipi: t.ipi,
      cbs: t.cbs,
      ibs: ibs,
      seletivo: t.seletivo,
      testeCbs: t.testeCbs,
      testeIbs: t.testeIbs,
      memoria: memoria,
      sobra: sobra || 0n
    };
  }

  function hoje(op, ctx) {
    const vo = ctx.vo;
    const t = vazia();
    const memoria = [];
    memoria.push("Valor da operação: R$ " + D.reais(vo));
    let sit = OFICIAL;
    if (ctx.pagaIss) {
      t.iss = cobrar(vo, ctx.iss);
      sit = DISPUTA;
      memoria.push("ISS: " + D.reais(vo) + " × " + D.pct(ctx.iss) + "% = R$ " + D.reais(t.iss));
    } else if (ctx.pagaIcms) {
      if (!D.zero(ctx.ipiAliq)) {
        t.ipi = cobrar(vo, ctx.ipiAliq);
        memoria.push("IPI: " + D.reais(vo) + " × " + D.pct(ctx.ipiAliq) + "% = R$ " + D.reais(t.ipi));
      }
      const ipiNaBase = ctx.ipiNaBase ? t.ipi : 0n;
      const um = D.parse("1");
      const base = D.dinheiro(D.mul(D.add(vo, ipiNaBase), D.sub(um, D.fracao(ctx.reducao))));
      if (!ctx.entre) {
        t.icms = cobrar(base, ctx.icms);
        memoria.push("ICMS: " + D.reais(base) + " × " + D.pct(ctx.icms) + "% = R$ " + D.reais(t.icms));
      } else {
        t.icms = cobrar(base, ctx.inter);
        memoria.push("ICMS da origem: " + D.reais(base) + " × " + D.pct(ctx.inter) + "% = R$ " + D.reais(t.icms));
        if (ctx.temDifal) {
          t.difal = cobrar(base, D.sub(ctx.icms, ctx.inter));
          memoria.push("DIFAL do destino: " + D.reais(base) + " × (" + D.pct(ctx.icms) + "% − " + D.pct(ctx.inter) + "%) = R$ " + D.reais(t.difal));
        }
      }
      if (!D.zero(ctx.fcp) && (!ctx.entre || ctx.temDifal)) {
        t.fcp = cobrar(base, ctx.fcp);
        memoria.push("Fundo de combate à pobreza: " + D.reais(base) + " × " + D.pct(ctx.fcp) + "% = R$ " + D.reais(t.fcp));
      }
      sit = INFORMADO;
    }
    const icmsTotal = D.add(D.add(t.icms, t.difal), t.fcp);
    const basePc = D.sub(vo, icmsTotal);
    t.pis = cobrar(basePc, ctx.pis);
    t.cofins = cobrar(basePc, ctx.cofins);
    memoria.push("PIS: " + D.reais(basePc) + " × " + D.pct(ctx.pis) + "% = R$ " + D.reais(t.pis));
    memoria.push("Cofins: " + D.reais(basePc) + " × " + D.pct(ctx.cofins) + "% = R$ " + D.reais(t.cofins));
    const liquido = D.sub(D.sub(D.sub(vo, icmsTotal), t.iss), D.add(t.pis, t.cofins));
    const final = D.add(vo, t.ipi);
    memoria.push("Preço líquido: R$ " + D.reais(liquido));
    memoria.push("Preço final: R$ " + D.reais(final));
    return fechar("hoje", "Hoje", false, sit, liquido, final, t, memoria, 0n);
  }

  function aliquotas(ano) {
    if (ano < 2029) {
      return {
        cbs: D.parse(T.cbsAntes),
        ibsE: D.parse(T.ibsEstadoAntes),
        ibsM: D.parse(T.ibsMunicipioAntes),
        fator: D.parse(T.fator[String(ano)]),
        sit: ano >= 2028 ? PROJECAO : OFICIAL
      };
    }
    const cen = T.cenarios[ano && "cgibs"];
    return null;
  }

  function aliquotasDe(op, ano) {
    if (ano < 2029) return aliquotas(ano);
    const cen = T.cenarios[op.cenario] || T.cenarios.cgibs;
    const parte = D.parse(T.parte[String(ano)]);
    const ibsCheio = D.parse(cen.ibs);
    const cheioEstado = D.dinheiro(D.div(D.mul(ibsCheio, D.parse(T.rateioEstado)), D.parse(T.rateioTotal)));
    const cheioMun = D.sub(ibsCheio, cheioEstado);
    return {
      cbs: D.parse(cen.cbs),
      ibsE: D.aliquota(D.div(D.mul(cheioEstado, parte), D.parse("100"))),
      ibsM: D.aliquota(D.div(D.mul(cheioMun, parte), D.parse("100"))),
      fator: D.parse(T.fator[String(ano)]),
      sit: PROJECAO
    };
  }

  function produtoSeletivo(op) {
    if (op.tipo !== "mercadoria" || op.papel !== "fabrica" || !op.seletivo) return null;
    return T.seletivo.find(function (s) { return s.id === op.seletivo; }) || null;
  }

  function montar(op, ctx, liquido, ali, sobra) {
    const t = vazia();
    const memoria = [];
    let sit = ali.sit;
    const redutor = ctx.governo ? D.parse(T.redutorGoverno) : 0n;
    if (ctx.governo && ali.sit < PROJECAO && opAnoProjecao(ali)) sit = PROJECAO;
    memoria.push("Preço líquido: R$ " + D.reais(liquido));
    const prod = ctx.seletivo;
    if (prod && prod.aliquota) {
      const aliq = D.parse(prod.aliquota);
      t.seletivo = cobrar(liquido, aliq);
      memoria.push("Imposto Seletivo: " + D.reais(liquido) + " × " + D.pct(aliq) + "% = R$ " + D.reais(t.seletivo));
    }
    const nova = D.add(liquido, t.seletivo);
    const cbsE = efetiva(ali.cbs, ctx.redCbs, redutor);
    const ibsEE = efetiva(ali.ibsE, ctx.redIbs, redutor);
    const ibsME = efetiva(ali.ibsM, ctx.redIbs, redutor);
    t.cbs = cobrar(nova, cbsE);
    t.ibsEstado = cobrar(nova, ibsEE);
    t.ibsMunicipio = cobrar(nova, ibsME);
    memoria.push("CBS: " + D.reais(nova) + " × " + D.pct(cbsE) + "% = R$ " + D.reais(t.cbs));
    memoria.push("IBS do estado: " + D.reais(nova) + " × " + D.pct(ibsEE) + "% = R$ " + D.reais(t.ibsEstado));
    memoria.push("IBS do município: " + D.reais(nova) + " × " + D.pct(ibsME) + "% = R$ " + D.reais(t.ibsMunicipio));
    const novos = D.add(D.add(t.cbs, t.ibsEstado), t.ibsMunicipio);
    if (!D.zero(ali.fator) && (ctx.pagaIss || ctx.pagaIcms)) {
      const noAno = function (a) { return D.aliquota(D.mul(a, D.fracao(ali.fator))); };
      const interna = noAno(ctx.icms);
      const inter = ctx.entre ? noAno(ctx.inter) : 0n;
      const fcp = ctx.entre && !ctx.temDifal ? 0n : noAno(ctx.fcp);
      const iss = noAno(ctx.iss);
      const soInter = ctx.entre && !ctx.temDifal;
      const cheia = ctx.pagaIss ? iss : soInter ? inter : D.add(interna, fcp);
      const um = D.parse("1");
      const fica = D.sub(um, D.fracao(ctx.reducao));
      const dentro = D.add(nova, novos);
      const denom = D.sub(um, D.mul(D.fracao(cheia), fica));
      const velha = D.dinheiro(D.mul(D.div(dentro, denom), fica));
      const sitVelho = D.zero(novos) ? Math.max(OFICIAL, INFORMADO) : DISPUTA;
      if (sitVelho > sit) sit = sitVelho;
      if (ctx.pagaIss) {
        t.iss = cobrar(velha, iss);
        memoria.push("ISS: " + D.reais(velha) + " × " + D.pct(iss) + "% = R$ " + D.reais(t.iss));
      } else {
        const aliqIcms = ctx.entre ? inter : interna;
        t.icms = cobrar(velha, aliqIcms);
        memoria.push((ctx.entre ? "ICMS da origem: " : "ICMS: ") + D.reais(velha) + " × " + D.pct(aliqIcms) + "% = R$ " + D.reais(t.icms));
        if (ctx.temDifal) {
          t.difal = cobrar(velha, D.sub(interna, inter));
          memoria.push("DIFAL do destino: " + D.reais(velha) + " × (" + D.pct(interna) + "% − " + D.pct(inter) + "%) = R$ " + D.reais(t.difal));
        }
        if (!D.zero(fcp)) {
          t.fcp = cobrar(velha, fcp);
          memoria.push("Fundo de combate à pobreza: " + D.reais(velha) + " × " + D.pct(fcp) + "% = R$ " + D.reais(t.fcp));
        }
      }
    }
    const velhos = D.add(D.add(D.add(t.icms, t.difal), t.fcp), t.iss);
    const final = D.add(D.add(nova, novos), velhos);
    memoria.push("Preço final: R$ " + D.reais(final));
    return { tributos: t, liquido: liquido, final: final, sit: sit, memoria: memoria, sobra: sobra || 0n };
  }

  function opAnoProjecao() {
    return false;
  }

  function fatorReforma(ctx, ali) {
    const um = D.parse("1");
    const redutor = ctx.governo ? D.parse(T.redutorGoverno) : 0n;
    const novos = D.add(D.add(
      D.fracao(efetiva(ali.cbs, ctx.redCbs, redutor)),
      D.fracao(efetiva(ali.ibsE, ctx.redIbs, redutor))
    ), D.fracao(efetiva(ali.ibsM, ctx.redIbs, redutor)));
    let sel = 0n;
    if (ctx.seletivo && ctx.seletivo.aliquota) sel = D.fracao(D.parse(ctx.seletivo.aliquota));
    let velho = 0n;
    if (ctx.pagaIss) velho = D.mul(D.fracao(ctx.iss), D.fracao(ali.fator));
    else if (ctx.pagaIcms) {
      const aliquota = ctx.entre && !ctx.temDifal ? ctx.inter : D.add(ctx.icms, ctx.fcp);
      velho = D.mul(D.mul(D.fracao(aliquota), D.fracao(ali.fator)), D.sub(um, D.fracao(ctx.reducao)));
    }
    const g = D.div(um, D.sub(um, velho));
    return D.mul(D.add(um, sel), D.mul(D.add(um, novos), g));
  }

  function segurar(op, ctx, alvo, ali) {
    const chute = D.dinheiro(D.div(alvo, fatorReforma(ctx, ali)));
    let melhor = chute;
    let menor = null;
    let sobra = 0n;
    for (let c = -6; c <= 6; c++) {
      const ajuste = D.parse((Math.abs(c) / 100).toFixed(2));
      const liquido = c < 0 ? D.sub(chute, ajuste) : D.add(chute, ajuste);
      const conta = montar(op, ctx, liquido, ali, 0n);
      const diff = D.sub(alvo, conta.final);
      const dist = D.abs(diff);
      if (menor === null || dist <= menor) {
        menor = dist;
        melhor = liquido;
        sobra = diff;
      }
    }
    return montar(op, ctx, melhor, ali, sobra);
  }

  function teste(ctx, base, aliTeste) {
    const t = vazia();
    t.icms = base.icms;
    t.difal = base.difal;
    t.fcp = base.fcp;
    t.iss = base.iss;
    t.pis = base.pis;
    t.cofins = base.cofins;
    t.ipi = base.ipi;
    t.testeCbs = cobrar(base.precoLiquido, efetiva(D.parse(T.cbsTeste), ctx.redCbs, 0n));
    t.testeIbs = cobrar(base.precoLiquido, efetiva(D.parse(T.ibsTeste), ctx.redIbs, 0n));
    const memoria = base.memoria.slice();
    memoria.push("CBS de teste, fora do preço: " + D.reais(base.precoLiquido) + " × " + D.pct(efetiva(D.parse(T.cbsTeste), ctx.redCbs, 0n)) + "% = R$ " + D.reais(t.testeCbs));
    memoria.push("IBS de teste, fora do preço: " + D.reais(base.precoLiquido) + " × " + D.pct(efetiva(D.parse(T.ibsTeste), ctx.redIbs, 0n)) + "% = R$ " + D.reais(t.testeIbs));
    return { tributos: t, memoria: memoria, ali: aliTeste };
  }

  function dataDoPeriodo(id) {
    return {
      "2026": "2026-06-01",
      "2027-01": "2027-01-15",
      "2027-03": "2027-06-01",
      "2028": "2028-06-01",
      "2029": "2029-06-01",
      "2030": "2030-06-01",
      "2031": "2031-06-01",
      "2032": "2032-06-01",
      "2033": "2033-06-01"
    }[id];
  }

  function periodoSimples(id) {
    const data = dataDoPeriodo(id);
    const achado = T.simples.periodos.find(function (item) { return item.de <= data && data <= item.ate; });
    if (!achado) throw new Error("Sem tabela do Simples em " + id + ".");
    return achado;
  }

  function tetoDoIss(id) {
    const data = dataDoPeriodo(id);
    return (T.simples.tetoIss || []).find(function (item) { return item.de <= data && data <= item.ate; }) || null;
  }

  function faixaSimples(receita) {
    const limites = T.simples.limites;
    for (let i = 0; i < limites.length; i++) {
      if (receita <= D.parse(limites[i])) return i;
    }
    throw new Error("O Simples vai até R$ 4.800.000,00 em 12 meses.");
  }

  function efetivaSimples(faixa, receita) {
    const nominal = D.parse(faixa.nominal);
    if (receita === 0n) return nominal;
    return D.sub(nominal, D.mul(D.div(D.parse(faixa.deduzir), receita), D.parse("100")));
  }

  function chaveSimples(nome) {
    return nome === "ibsDoDas" ? "ibs" : nome;
  }

  function sharesSimples(rep, mercadoria, parte) {
    const out = {};
    Object.keys(rep).forEach(function (nome) {
      if (nome !== "icmsOuIssComIbs") {
        out[chaveSimples(nome)] = D.parse(rep[nome]);
        return;
      }
      const cheio = D.parse(rep[nome]);
      const ibs = D.div(D.mul(cheio, parte), D.parse("100"));
      if (parte < D.parse("100")) out[mercadoria ? "icms" : "iss"] = D.sub(cheio, ibs);
      out.ibs = ibs;
    });
    return out;
  }

  function dasSimples(anexo, receita12, preco, periodoId) {
    const mercadoria = anexo === "I" || anexo === "II";
    const tabela = periodoSimples(periodoId);
    const i = faixaSimples(receita12);
    const faixa = tabela.faixas[anexo] && tabela.faixas[anexo][i];
    if (!faixa) throw new Error("Anexo do Simples desconhecido.");
    const efetiva = efetivaSimples(faixa, receita12);
    const parte = periodoId >= "2029" ? D.parse(T.parte[periodoId] || "0") : 0n;
    const shares = sharesSimples(tabela.reparticao[anexo][i], mercadoria, parte);
    const percentuais = {};
    Object.keys(shares).forEach(function (nome) {
      percentuais[nome] = D.mul(efetiva, D.fracao(shares[nome]));
    });
    const teto = tetoDoIss(periodoId);
    const acima = teto && (anexo === "III" ? teto.III : anexo === "IV" ? teto.IV : null);
    if (i === 4 && teto && acima && (percentuais.iss || 0n) > D.parse(teto.teto)) {
      const excesso = D.sub(efetiva, D.parse(teto.teto));
      Object.keys(percentuais).forEach(function (nome) { delete percentuais[nome]; });
      Object.keys(acima).forEach(function (nome) {
        percentuais[chaveSimples(nome)] = D.mul(excesso, D.fracao(D.parse(acima[nome])));
      });
      percentuais.iss = D.parse(teto.teto);
    }
    const valores = {};
    let total = 0n;
    ["irpj", "csll", "cpp", "pis", "cofins", "icms", "iss", "cbs", "ibs"].forEach(function (nome) {
      const ali = percentuais[nome] || 0n;
      const valor = ali === 0n ? 0n : D.dinheiro(D.div(D.mul(preco, ali), D.parse("100")));
      valores[nome] = valor;
      total += valor;
    });
    return { efetiva: efetiva, faixa: i + 1, valores: valores, total: total, percentuais: percentuais };
  }

  function tributosDoDas(valores) {
    const t = vazia();
    t.irpj = valores.irpj || 0n;
    t.csll = valores.csll || 0n;
    t.cpp = valores.cpp || 0n;
    t.pis = valores.pis || 0n;
    t.cofins = valores.cofins || 0n;
    t.icms = valores.icms || 0n;
    t.iss = valores.iss || 0n;
    t.cbs = valores.cbs || 0n;
    t.ibsEstado = valores.ibs || 0n;
    return t;
  }

  const NOME_DAS = {
    irpj: "IRPJ",
    csll: "CSLL",
    cpp: "Contribuição previdenciária (CPP)",
    pis: "PIS",
    cofins: "Cofins",
    icms: "ICMS",
    iss: "ISS",
    cbs: "CBS",
    ibs: "IBS"
  };

  function memoriaDoDas(anexo, receita12, preco, das) {
    const memoria = [];
    memoria.push("Anexo " + anexo + ", faixa " + das.faixa + ". Receita de 12 meses: R$ " + D.reais(receita12) + ".");
    memoria.push("Alíquota efetiva do Simples: " + D.pct(das.efetiva) + "%.");
    Object.keys(NOME_DAS).forEach(function (nome) {
      const valor = das.valores[nome];
      if (!valor) return;
      memoria.push(NOME_DAS[nome] + ": " + D.reais(preco) + " × " + D.pct(das.percentuais[nome]) + "% = R$ " + D.reais(valor));
    });
    memoria.push("DAS desta venda: R$ " + D.reais(das.total));
    memoria.push("Preço líquido: R$ " + D.reais(D.sub(preco, das.total)));
    memoria.push("Preço final: R$ " + D.reais(preco));
    return memoria;
  }

  function fecharDas(id, nome, teste, preco, das, memoria) {
    return fechar(id, nome, teste, OFICIAL, D.sub(preco, das.total), preco, tributosDoDas(das.valores), memoria, 0n);
  }

  function compararSimples(op) {
    let receitaTexto = op.receita12 == null ? "0" : String(op.receita12).trim();
    if (/^\d{1,3}(\.\d{3})+$/.test(receitaTexto)) receitaTexto = receitaTexto.replace(/\./g, "");
    const receita = n(br(receitaTexto), "Receita de 12 meses");
    if (receita < 0n) throw new Error("A receita de 12 meses não pode ser negativa.");
    if (receita > D.parse(T.simples.teto)) throw new Error("O Simples vai até R$ 4.800.000,00 em 12 meses.");
    const anexo = String(op.anexo || "I").toUpperCase();
    if (op.vo <= 0n) throw new Error("O valor da venda precisa ser maior que zero.");
    const hojeDas = dasSimples(anexo, receita, op.vo, "2026");
    const hoje = fecharDas("hoje", "Hoje", false, op.vo, hojeDas, memoriaDoDas(anexo, receita, op.vo, hojeDas));
    const sobraHoje = D.sub(D.parse("1"), D.fracao(hojeDas.efetiva));
    const periodos = PERIODOS.map(function (p) {
      if (p.teste) return fecharDas(p.id, p.nome, true, op.vo, hojeDas, hoje.memoria.slice());
      const previa = dasSimples(anexo, receita, op.vo, p.id);
      const sobra = D.sub(D.parse("1"), D.fracao(previa.efetiva));
      const preco = op.segurar ? op.vo : D.dinheiro(D.div(D.mul(op.vo, sobraHoje), sobra));
      const das = preco === op.vo ? previa : dasSimples(anexo, receita, preco, p.id);
      return fecharDas(p.id, p.nome, false, preco, das, memoriaDoDas(anexo, receita, preco, das));
    });
    const avisos = [
      "Anexo " + anexo + ", faixa " + hojeDas.faixa + ". Alíquota efetiva de " + D.pct(hojeDas.efetiva) + "%. IRPJ, CSLL e CPP continuam no DAS."
    ];
    if (receita > D.parse(T.simples.sublimite)) {
      avisos.push("Nessa faixa, ICMS, ISS e IBS não entram no DAS. Esta conta mostra só a parte de dentro.");
    }
    return { semConta: null, hoje: hoje, periodos: periodos, avisos: avisos, classe: null, simples: true, interestadual: null };
  }

  function comparar(entrada) {
    const op = Object.assign({
      tipo: "mercadoria",
      vendedor: "lucroReal",
      comprador: "consumidorFinal",
      papel: "revende",
      pisCofins: "normal",
      cenario: "cgibs",
      classificacao: "000001",
      origem: "SP",
      destino: "SP"
    }, entrada || {});
    op.valor = br(op.valor);
    op.frete = br(op.frete);
    op.desconto = br(op.desconto);
    op.icms = br(op.icms);
    op.iss = br(op.iss);
    op.fcp = br(op.fcp);
    op.ipi = br(op.ipi);
    op.reducaoBase = br(op.reducaoBase);

    const classe = classeDe(op.classificacao || "000001");
    const avisos = [];
    const empresa = op.comprador === "lucroReal" || op.comprador === "lucroPresumido";
    const mercadoria = op.tipo === "mercadoria";
    const pagaIss = op.tipo === "servico" && op.semIss !== "icms";
    const pagaIcms = mercadoria || op.semIss === "icms";
    const entre = mercadoria && op.origem !== op.destino;
    const temDifal = entre && !(empresa && !!op.compradorRevende);
    const pc = pisCofins(op);
    const ctx = {
      vo: D.sub(D.add(n(op.valor, "Valor"), n(op.frete, "Frete")), n(op.desconto, "Desconto")),
      pagaIss: pagaIss,
      pagaIcms: pagaIcms,
      entre: entre,
      temDifal: temDifal,
      icms: n(op.icms, "ICMS"),
      iss: n(op.iss, "ISS"),
      fcp: n(op.fcp, "FCP"),
      ipiAliq: mercadoria && op.papel !== "revende" ? n(op.ipi, "IPI") : 0n,
      ipiNaBase: !(empresa && !!op.compradorRevende),
      reducao: n(op.reducaoBase, "Redução da base"),
      inter: interestadual(op),
      pis: pc.pis,
      cofins: pc.cofins,
      redCbs: D.parse(classe.reducaoCbs),
      redIbs: D.parse(classe.reducaoIbs),
      governo: op.comprador === "governo",
      seletivo: produtoSeletivo(op)
    };
    if (ctx.vo <= 0n) throw new Error("O valor da venda precisa ser maior que zero.");
    if (op.vendedor === "simples") return compararSimples({ vo: ctx.vo, receita12: op.receita12, anexo: op.anexo, segurar: op.segurar });

    const base = hoje(op, ctx);
    if (!classe.temConta) {
      return { semConta: classe.motivo || "Esta classificação ainda não entra na conta.", hoje: base, periodos: [], avisos: [], classe: classe };
    }
    if (ctx.seletivo && ctx.seletivo.motivo) {
      return { semConta: ctx.seletivo.motivo, hoje: base, periodos: [], avisos: [], classe: classe };
    }
    if (!D.zero(ctx.ipiAliq)) {
      avisos.push("O IPI vai a zero quando a CBS começa, menos para produtos da Zona Franca. A lista ainda não saiu.");
    }
    if (ctx.governo) {
      avisos.push("Na compra do governo, CBS e IBS usam o redutor de 39,7%.");
    }
    if (pagaIss) {
      avisos.push("A base de PIS e Cofins com ISS ainda está em disputa. Esta conta não tira o ISS dessa base.");
    }

    const periodos = PERIODOS.map(function (p) {
      if (p.teste) {
        const copia = teste(ctx, base);
        return fechar(p.id, p.nome, true, INFORMADO > sitNumero(base.situacao) ? INFORMADO : sitNumero(base.situacao), base.precoLiquido, base.precoFinal, copia.tributos, copia.memoria, 0n);
      }
      const ali = aliquotasDe(op, p.ano);
      const conta = op.segurar ? segurar(op, ctx, base.precoFinal, ali) : montar(op, ctx, base.precoLiquido, ali, 0n);
      return fechar(p.id, p.nome, false, conta.sit, conta.liquido, conta.final, conta.tributos, conta.memoria, conta.sobra);
    });

    const sitHoje = sitNumero(base.situacao);
    periodos.forEach(function (p) {
      if (p.teste && sitNumero(p.situacao) < sitHoje) p.situacao = base.situacao;
      if (p.teste) p.situacao = base.situacao;
    });

    return { semConta: null, hoje: base, periodos: periodos, avisos: avisos, classe: classe, interestadual: entre ? D.pct(ctx.inter) : null };
  }

  function sitNumero(nome) {
    const i = NOME_SIT.indexOf(nome);
    return i < 0 ? 0 : i;
  }

  return {
    comparar: comparar,
    periodos: PERIODOS,
    reais: D.reais,
    pct: D.pct,
    tabelas: T
  };
});
