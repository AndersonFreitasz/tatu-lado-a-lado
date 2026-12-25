const { comparar, reais } = require("./motor.js");

function preco(r, id) {
  if (id === "hoje") return reais(r.hoje.precoFinal);
  const p = r.periodos.find(function (item) { return item.id === id; });
  if (!p) throw new Error("sem período " + id);
  return reais(p.precoFinal);
}

function campo(r, id, nome) {
  const p = id === "hoje" ? r.hoje : r.periodos.find(function (item) { return item.id === id; });
  return reais(p[nome]);
}

let falhas = 0;
function igual(nome, obtido, esperado) {
  if (obtido !== esperado) {
    falhas += 1;
    console.log("FALHOU " + nome + ": " + obtido + " != " + esperado);
  }
}

function venda(extra) {
  return Object.assign({
    tipo: "mercadoria",
    valor: "1000",
    vendedor: "lucroReal",
    comprador: "consumidorFinal",
    origem: "SP",
    destino: "SP",
    classificacao: "000001",
    icms: "18"
  }, extra);
}

const mercadoria = comparar(venda({}));
igual("mercadoria hoje", preco(mercadoria, "hoje"), "1.000,00");
igual("mercadoria líquido", campo(mercadoria, "hoje", "precoLiquido"), "744,15");
igual("mercadoria pis+cofins", reais(mercadoria.hoje.pis + mercadoria.hoje.cofins), "75,85");
igual("mercadoria 2027", preco(mercadoria, "2027-03"), "1.002,78");
igual("mercadoria icms 2027", campo(mercadoria, "2027-03", "icms"), "180,50");
igual("mercadoria cbs 2027", campo(mercadoria, "2027-03", "cbs"), "77,39");
igual("mercadoria ibs 2027", campo(mercadoria, "2027-03", "ibs"), "0,74");
igual("mercadoria 2029", preco(mercadoria, "2029"), "986,40");
igual("mercadoria 2030", preco(mercadoria, "2030"), "981,92");
igual("mercadoria 2031", preco(mercadoria, "2031"), "977,61");
igual("mercadoria 2032", preco(mercadoria, "2032"), "973,49");
igual("mercadoria 2033", preco(mercadoria, "2033"), "951,85");
igual("mercadoria cbs 2033", campo(mercadoria, "2033", "cbs"), "68,54");
igual("mercadoria ibs 2033", campo(mercadoria, "2033", "ibs"), "139,16");
igual("mercadoria teste", reais(mercadoria.periodos[0].testeCbs + mercadoria.periodos[0].testeIbs), "7,44");
igual("mercadoria situação 2027", mercadoria.periodos.find(p => p.id === "2027-03").situacao, "em disputa");
igual("mercadoria situação 2033", mercadoria.periodos.find(p => p.id === "2033").situacao, "projeção");

const servico = comparar(venda({
  tipo: "servico", vendedor: "lucroPresumido", icms: "0", iss: "5"
}));
igual("serviço 2027", preco(servico, "2027-03"), "1.062,55");
igual("serviço 2033", preco(servico, "2033"), "1.168,45");
igual("serviço líquido", campo(servico, "hoje", "precoLiquido"), "913,50");
igual("serviço situação hoje", servico.hoje.situacao, "em disputa");

const escola = comparar(venda({
  tipo: "servico", vendedor: "lucroPresumido", icms: "0", iss: "5", classificacao: "200028"
}));
igual("escola 2027", preco(escola, "2027-03"), "1.001,96");
igual("escola 2033", preco(escola, "2033"), "1.015,48");
igual("escola cbs 2033", campo(escola, "2033", "cbs"), "33,65");

const advocacia = comparar(venda({
  tipo: "servico", vendedor: "lucroPresumido", icms: "0", iss: "5", classificacao: "200052"
}));
igual("advocacia 2027", preco(advocacia, "2027-03"), "1.032,25");
igual("advocacia 2033", preco(advocacia, "2033"), "1.091,96");

const arroz = comparar(venda({
  valor: "100", icms: "7", classificacao: "200003", pisCofins: "zero"
}));
igual("arroz 2027", preco(arroz, "2027-03"), "100,00");
igual("arroz 2033", preco(arroz, "2033"), "93,00");
igual("arroz situação 2027", arroz.periodos.find(p => p.id === "2027-03").situacao, "informado");

const entre = comparar(venda({
  valor: "500", destino: "BA", icms: "20.5"
}));
igual("entre hoje icms", campo(entre, "hoje", "icms"), "35,00");
igual("entre hoje difal", campo(entre, "hoje", "difal"), "67,50");
igual("entre 2027", preco(entre, "2027-03"), "501,40");
igual("entre 2033", preco(entre, "2033"), "461,41");
igual("entre difal 2029", campo(entre, "2029", "difal"), "59,70");

const cerveja = comparar(venda({
  valor: "200",
  comprador: "lucroReal",
  compradorRevende: true,
  papel: "fabrica",
  ipi: "3.9",
  icms: "20",
  seletivo: "cerveja"
}));
igual("cerveja hoje", preco(cerveja, "hoje"), "207,80");
igual("cerveja líquido", campo(cerveja, "hoje", "precoLiquido"), "145,20");
igual("cerveja 2027", preco(cerveja, "2027-03"), "209,00");
igual("cerveja seletivo", campo(cerveja, "2027-03", "seletivo"), "6,10");
igual("cerveja 2033", preco(cerveja, "2033"), "193,52");

const internet = comparar(venda({
  tipo: "servico",
  semIss: "icms",
  valor: "500",
  pisCofins: "cumulativo",
  icms: "18",
  iss: "0"
}));
igual("internet pis+cofins", reais(internet.hoje.pis + internet.hoje.cofins), "14,96");
igual("internet 2027", preco(internet, "2027-03"), "532,34");
igual("internet 2033", preco(internet, "2033"), "505,29");

const segura = comparar(venda({
  tipo: "servico", vendedor: "lucroPresumido", icms: "0", iss: "5", segurar: true
}));
igual("segura 2027 final", preco(segura, "2027-03"), "1.000,00");
igual("segura 2027 líquido", campo(segura, "2027-03", "precoLiquido"), "859,73");
igual("segura 2033 líquido", campo(segura, "2033", "precoLiquido"), "781,80");
igual("segura 2031 final", preco(segura, "2031"), "1.000,01");

const frete = comparar(venda({
  tipo: "servico", semIss: "icms", destino: "BA", icms: "7", iss: "0"
}));
igual("frete 2027", preco(frete, "2027-03"), "1.002,78");
igual("frete 2033", preco(frete, "2033"), "1.079,53");

function simples(extra) {
  return comparar(Object.assign({
    vendedor: "simples",
    anexo: "I",
    receita12: "600000",
    valor: "1000",
    tipo: "mercadoria"
  }, extra));
}
const das = simples({});
igual("simples 2027", preco(das, "2027-03"), "1.000,00");
igual("simples 2033", preco(das, "2033"), "1.000,00");
igual("simples líquido", campo(das, "hoje", "precoLiquido"), "928,10");
igual("simples icms", campo(das, "hoje", "icms"), "24,09");
igual("simples cbs 2027", campo(das, "2027-03", "cbs"), "11,02");
igual("simples ibs 2027", campo(das, "2027-03", "ibs"), "0,12");
igual("simples cbs 2033", campo(das, "2033", "cbs"), "11,14");
igual("simples ibs 2033", campo(das, "2033", "ibs"), "24,09");
igual("simples icms 2029", campo(das, "2029", "icms"), "21,68");

const mes = simples({ valor: "50000" });
igual("simples mês irpj", campo(mes, "hoje", "irpj"), "197,72");
igual("simples mês cpp", campo(mes, "hoje", "cpp"), "1.509,90");
igual("simples mês icms", campo(mes, "hoje", "icms"), "1.204,32");
igual("simples mês cbs 2029", campo(mes, "2029", "cbs"), "557,22");
igual("simples mês ibs 2033", campo(mes, "2033", "ibs"), "1.204,32");

const teto = simples({ tipo: "servico", anexo: "III", valor: "250000", receita12: "3000000" });
igual("simples iss", campo(teto, "hoje", "iss"), "12.500,00");
igual("simples teto irpj", campo(teto, "hoje", "irpj"), "1.777,71");
igual("simples teto pis", campo(teto, "hoje", "pis"), "1.234,35");
igual("simples teto 2029 iss", campo(teto, "2029", "iss"), "11.250,00");
igual("simples teto 2029 cbs", campo(teto, "2029", "cbs"), "6.873,17");

const sexta = simples({ receita12: "4800000" });
igual("simples sexta 2027", preco(sexta, "2027-03"), "998,88");
igual("simples sexta aviso", sexta.avisos.some(function (t) { return t.indexOf("não entram no DAS") >= 0 }) ? "sim" : "não", "sim");
const sextaCheia = simples({ valor: "400000", receita12: "4800000", segurar: true });
igual("simples sexta irpj", campo(sextaCheia, "2027-03", "irpj"), "5.988,78");
igual("simples sexta cbs", campo(sextaCheia, "2027-03", "cbs"), "15.002,82");
igual("simples sexta cpp", campo(sextaCheia, "2027-03", "cpp"), "18.671,94");

if (falhas) {
  console.log(falhas + " falha(s)");
  process.exit(1);
}
console.log("Tudo certo: os exemplos publicados fecham no centavo.");
