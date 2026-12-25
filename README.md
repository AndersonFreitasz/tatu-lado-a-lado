# O TATU Lado a Lado

**Comparador aberto de IBS e CBS da [TATU](https://erpvalor.com.br)** — descreva uma venda e compare o preço de hoje lado a lado com o preço projetado de cada ano, de **2026 a 2033**, nos 26 estados e no Distrito Federal.

> **Teste online agora:** [https://erpvalor.com.br/LADO-LADO/](https://erpvalor.com.br/LADO-LADO/)

![Tela principal da calculadora O TATU Lado a Lado](docs/tela-principal.png)

> **Aviso:** A TATU não é a Receita Federal e não tem vínculo institucional com a Receita nem com o Comitê Gestor do IBS. A página não substitui o contador, não apura o mês e não emite nota.

---

## Prévia da abertura

![Tela de carregamento O TATU Lado a Lado — Base da Receita Federal V0074](docs/tela-abertura.png)

---

## O que a página calcula

Uma venda no **Lucro Real**, no **Lucro Presumido** ou no **Simples Nacional**, nos **26 estados e no Distrito Federal**:

- **Hoje:** ICMS ou ISS, PIS, Cofins e, quando cabe, IPI.
- **De março de 2027 em diante:** CBS, IBS e, na indústria, Imposto Seletivo em percentual.
- **No Simples Nacional:** a alíquota efetiva do DAS, pelo anexo e pela receita de 12 meses. IRPJ, CSLL e CPP continuam no DAS. O preço da nota só muda quando essa efetiva muda.
- **A conta aberta na tela, ano a ano**, com opção de repassar o imposto ou segurar o preço.
- **De 2029 a 2033 (regime regular):** a soma de CBS e IBS é projeção. O cenário padrão é a estimativa do CGIBS, **27,91%** (CBS 9,21% e IBS 18,7%). No Simples, a divisão do DAS desses anos está na lei; a barra não fica listrada.

## O que fica de fora

MEI, substituição tributária, combustível por litro, cigarro, veículo, plano de saúde e cashback. Quando a classificação não tem conta, a tela diz o motivo.

## Conferência no centavo

- **Lucro Real (SP, ICMS 18%, venda de R$ 1.000,00):** fecha em **R$ 1.002,78** em março de 2027 e em **R$ 951,85** em 2033.
- **Simples Nacional (Anexo I, receita de R$ 600.000 em 12 meses, venda de R$ 1.000,00):** o preço fica em **R$ 1.000,00**. Em 2033, o DAS dessa venda leva CBS de **R$ 11,14** e IBS de **R$ 24,09**. Na 6ª faixa, a mesma venda de R$ 1.000,00 vai a **R$ 998,88** em 2027 e 2028.

Esses valores foram conferidos com os exemplos publicados do simulador citado abaixo. Para repetir a conferência neste repositório:

```bash
node js/testar.js
```

## Estrutura de arquivos

| Arquivo | Função |
| --- | --- |
| `index.html` | Página, texto, meta tags, os 27 entes da federação e os dados estruturados |
| `css/app.css` | Visual claro, calculadora e gráfico lado a lado, abertura de 10 segundos |
| `js/decimal.js` | Dinheiro e alíquota com arredondamento bancário, metade para o par |
| `js/tabelas.js` | Tabelas usadas na conta (gerado; não editar à mão) |
| `js/motor.js` | A conta no navegador: regime regular e Simples Nacional |
| `js/app.js` | Formulário, gráfico, tabela e abertura |
| `js/testar.js` | Conferência no centavo (roda no Node, não vai para a página) |
| `img/tatu-ibs-cbs.gif` | GIF da abertura |
| `img/tatu-biz.png` | Mascote do cabeçalho e ícone |
| `img/og.jpg` | Imagem de compartilhamento |
| `docs/tela-principal.png` | Captura de tela da calculadora em funcionamento |
| `docs/tela-abertura.png` | Captura de tela da abertura da calculadora |
| `robots.txt` | Liberado para busca; aponta o sitemap |
| `sitemap.xml` | Endereço público da ferramenta |
| `llms.txt` | Resumo em texto puro para respostas de IA |
| `.htaccess` | UTF-8, página inicial e lista de pasta desligada (uso na HostGator) |
| `servir.py` | Servidor local na porta 8780, nesta máquina e na rede |
| `iniciar.bat` | Abre o navegador e sobe o servidor local no Windows |

## Rodar localmente

É preciso **Python 3**.

1. Clone ou extraia este repositório em uma pasta.
2. Dê dois cliques em `iniciar.bat`, ou rode no terminal:
   ```bash
   python3 servir.py
   ```
   *(no Windows: `py -3 servir.py`)*
3. Abra `http://127.0.0.1:8780/` no navegador.

Toda a conta roda no navegador. O servidor local apenas entrega os arquivos estáticos.

## Publicar na HostGator

O pacote de hospedagem é outro arquivo (`TATU-Lado-a-Lado-HOSTGATOR.zip`), sem teste, servidor local nem este README.

1. No cPanel, abra o **Gerenciador de Arquivos**.
2. Entre em `public_html` e crie a pasta `LADO-LADO`, se ela ainda não existir.
3. Envie o `.zip` para dentro de `LADO-LADO` e extraia ali (`index.html` precisa ficar direto nessa pasta).
4. Apague o `.zip` depois de extrair.
5. Pastas em `755` e arquivos em `644`.
6. Confira em [https://erpvalor.com.br/LADO-LADO/](https://erpvalor.com.br/LADO-LADO/).

## Créditos e licença

- A página, o texto, o nome **O TATU Lado a Lado** e as imagens do mascote são da [TATU](https://erpvalor.com.br).
- O método da conta, em `js/motor.js` e `js/decimal.js`, é uma reimplementação em JavaScript do [Simulador da Reforma Tributária](https://github.com/ixdarlan/simulador-reforma-tributaria), de Darlan Alencar, licença MIT. O programa original é de mesa (C# / WPF); este repositório não inclui esse programa.
- As alíquotas de CBS, IBS e Imposto Seletivo saem da [calculadora do regime regular da Receita Federal](https://github.com/ReceitaFederal/calculadora-rtc-regime-regular), versão 1.7.3, base **V0074**.
- As faixas do Simples seguem a LC 123/2006 e a LC 214/2025, na forma publicada nas tabelas desse simulador.

O aviso completo da licença MIT está em [`LICENCA.md`](LICENCA.md).
