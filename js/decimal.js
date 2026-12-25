/* Dinheiro e alíquota com arredondamento bancário (metade para o par), em 8 casas internas. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TatuDecimal = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ESCALA = 8;
  const UNIDADE = 10n ** BigInt(ESCALA);

  function parse(texto) {
    if (typeof texto === "bigint") return texto;
    let s = String(texto == null ? "0" : texto).trim().replace(/\s/g, "");
    if (!s) return 0n;
    let neg = false;
    if (s[0] === "-") {
      neg = true;
      s = s.slice(1);
    }
    if (!/^\d+(\.\d+)?$/.test(s)) throw new Error("Número inválido: " + texto);
    const partes = s.split(".");
    const inteiro = partes[0];
    const frac = (partes[1] || "").padEnd(ESCALA, "0").slice(0, ESCALA);
    const n = BigInt(inteiro) * UNIDADE + BigInt(frac || "0");
    return neg ? -n : n;
  }

  function abs(n) {
    return n < 0n ? -n : n;
  }

  function roundDiv(num, den) {
    if (den === 0n) throw new Error("Divisão por zero.");
    const neg = (num < 0n) !== (den < 0n);
    let n = abs(num);
    const d = abs(den);
    const q = n / d;
    const r = n % d;
    const dobro = r * 2n;
    let out = q;
    if (dobro > d || (dobro === d && (q & 1n) === 1n)) out += 1n;
    return neg ? -out : out;
  }

  function round(n, casas) {
    const corta = ESCALA - casas;
    if (corta <= 0) return n;
    const f = 10n ** BigInt(corta);
    return roundDiv(n, f) * f;
  }

  function mul(a, b) {
    return roundDiv(a * b, UNIDADE);
  }

  function div(a, b) {
    return roundDiv(a * UNIDADE, b);
  }

  function fracao(porcento) {
    return div(porcento, parse("100"));
  }

  function texto(n, casas) {
    const r = round(n, casas);
    const neg = r < 0n;
    const a = abs(r);
    const inteiro = a / UNIDADE;
    const frac = (a % UNIDADE).toString().padStart(ESCALA, "0").slice(0, casas);
    return (neg ? "-" : "") + inteiro.toString() + (casas ? "," + frac : "");
  }

  function reais(n) {
    const t = texto(round(n, 2), 2);
    const neg = t.startsWith("-");
    const corpo = neg ? t.slice(1) : t;
    const pedacos = corpo.split(",");
    const comPonto = pedacos[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (neg ? "-" : "") + comPonto + "," + pedacos[1];
  }

  function pct(n) {
    let s = texto(round(n, 4), 4).replace(/0+$/, "").replace(/,$/, "");
    return s;
  }

  return {
    parse: parse,
    abs: abs,
    add: function (a, b) { return a + b; },
    sub: function (a, b) { return a - b; },
    mul: mul,
    div: div,
    fracao: fracao,
    round: round,
    dinheiro: function (n) { return round(n, 2); },
    aliquota: function (n) { return round(n, 4); },
    texto: texto,
    reais: reais,
    pct: pct,
    zero: function (n) { return n === 0n; },
    sinal: function (n) { return n === 0n ? "igual" : n > 0n ? "maior" : "menor"; }
  };
});
