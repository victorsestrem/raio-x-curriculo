# Raio-X do Currículo

[![CI](https://github.com/victorsestrem/raio-x-curriculo/actions/workflows/slabs-ci.yml/badge.svg)](https://github.com/victorsestrem/raio-x-curriculo/actions/workflows/slabs-ci.yml)
[![CodeQL](https://github.com/victorsestrem/raio-x-curriculo/actions/workflows/codeql.yml/badge.svg)](https://github.com/victorsestrem/raio-x-curriculo/actions/workflows/codeql.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

[English](README.md) · **Português**

> Solte seu currículo e o texto da vaga, veja o quanto eles combinam, descubra o que o robô de RH
> (ATS) não consegue ler e receba uma versão no modelo brasileiro ou americano. Tudo roda no seu
> navegador.

🚧 **Em construção.** A leitura do currículo, a nota de aderência, a leitura pelo robô de RH, o
download e a reescrita com IA grátis já funcionam. Colar a chave de outros provedores vem a seguir
(veja o [plano](#plano)).

## O que faz

1. **Nota de aderência (sem IA):** o que a vaga pede e o que o currículo mostra, em _tem_, _falta_ e
   _tem com outro nome_, com uma nota de 0 a 100.
2. **Leitura pelo robô de RH (sem IA):** duas colunas, tabela, texto dentro de imagem, seções com nome
   fora do padrão, datas, contato e tamanho.
3. **Reescrita honesta (IA opcional, grátis, com a sua conta):** tópicos no formato _ação +
   resultado_ e um resumo curto para a vaga. Usa só o que já está no currículo; o que falta vira
   pergunta para você, nunca uma linha inventada. Todo número ou nome da frase nova que não está no
   seu currículo é marcado antes de você aceitar, e a nota aparece antes e depois. Entre com a
   OpenRouter (só modelos grátis) ou copie o pedido para o chat de IA que você usa.
4. **Download (sem IA):** seu currículo em Word e PDF, no modelo BR ou US. O texto é o
   seu: só os títulos, o formato das datas e o tamanho da folha seguem o modelo, e ficam de fora os
   dados pessoais que ele não usa (como RG e CPF).

## Privacidade

- **Seu currículo só sai do seu computador se você enviar à IA, e você vê o texto exato antes.** Ele
  é lido e analisado dentro da aba do navegador. Não existe servidor nem banco de dados.
- **A única chamada de rede é a reescrita por IA que você liga**, direto do seu navegador para a
  OpenRouter, com a sua conta grátis. Tiramos e-mail, telefone, links e documentos nos formatos
  conhecidos, e as palavras do campo do nome quando aparecem como nome; o resto você confere,
  inclusive a vaga, e corrige o currículo antes de enviar. Só pedimos a modelos grátis cujo provedor
  não guarda nem treina com o texto
  ([ADR 0006](docs/adr/0006-ai-rewrite.md), em inglês).
- **A chave fica só na memória** e some quando você fecha ou recarrega a aba.
- A [política de segurança (CSP)](index.html) da página só permite conexão com a OpenRouter. Sem
  analytics, sem rastreador, sem script ou fonte de fora.

## Rodar no seu computador

Precisa do [Node.js](https://nodejs.org/) 24 (veja o [`.nvmrc`](.nvmrc)).

```bash
git clone https://github.com/victorsestrem/raio-x-curriculo.git
cd raio-x-curriculo
npm ci
npm run dev
```

Depois abra <http://localhost:5183/raio-x-curriculo/>.

## Comandos

| Comando             | O que faz                                                                |
| ------------------- | ------------------------------------------------------------------------ |
| `npm run dev`       | Servidor de desenvolvimento na porta 5183, com recarga automática        |
| `npm run build`     | Confere os tipos, gera `dist/` e já entrega a página pronta em HTML      |
| `npm run preview`   | Serve o build de produção na porta 4183                                  |
| `npm run typecheck` | TypeScript em modo estrito, sem gerar arquivo                            |
| `npm run lint`      | ESLint (typescript-eslint `strict` + regras de React Hooks)              |
| `npm run format`    | Formata o código com o Prettier (`format:check` só confere)              |
| `npm test`          | Testes de unidade com Vitest e cobertura (o domínio fica em 90% ou mais) |
| `npm run test:e2e`  | Testes de ponta a ponta com Playwright sobre o build de produção         |
| `npm run depcruise` | Reprova import que quebra a direção das camadas da arquitetura           |

## Arquitetura

**Ports and Adapters** (hexagonal). As regras do negócio ficam num núcleo de TypeScript puro; as
bibliotecas e o navegador ficam nas bordas. As dependências só apontam para dentro, e o
[dependency-cruiser](.dependency-cruiser.cjs) confere isso no CI. O diagrama das camadas está no
[README em inglês](README.md#architecture); o porquê da escolha, no
[ADR 0001](docs/adr/0001-ports-and-adapters.md).

```text
src/
  domain/          regras puras: sem DOM, sem rede, nenhuma biblioteca além do zod
  application/     casos de uso e portas (interfaces)
  infrastructure/  adaptadores que implementam as portas (a partir da fase 2)
  ui/              React; só conversa com application/
  main.tsx         ponto de montagem: liga a tela aos adaptadores
```

## Plano

| Fase | Entrega                                                              |
| ---- | -------------------------------------------------------------------- |
| 1    | Esqueleto: ferramentas, testes, CI, GitHub Pages, tela de entrada ✅ |
| 2    | Leitura: PDF e DOCX viram um currículo estruturado (JSON Resume)     |
| 3    | Nota de aderência, sem IA                                            |
| 4    | Checagens de leitura pelo robô de RH                                 |
| 5    | Exportar Word e PDF, modelos BR e US                                 |
| 6a   | Reescrita por IA grátis (OpenRouter ou pedido copiado), sem inventar |
| 6b   | Revisor de frases e perguntas de entrevista, sem IA                  |
| 6c   | Chaves coladas: Groq, Anthropic, OpenAI e Gemini pago                |
| 7    | Acabamento: 24 tamanhos de tela, acessibilidade, README com demo     |
| 8    | Auditoria completa: QA, pentest, reteste, 24 tamanhos, dependências  |
| 9    | Lançamento, depois da auditoria aprovada                             |

## Como contribuir

Contribuições são bem-vindas. Leia o [CONTRIBUTING.md](CONTRIBUTING.md) (em inglês) antes; a regra
que vem antes de todas é **nunca compartilhar currículo real**, só inventado. Siga o
[Código de Conduta](CODE_OF_CONDUCT.md). Falha de segurança vai pelo [SECURITY.md](SECURITY.md), em
particular.

## Licença

[MIT](LICENSE) © Victor Sestrem · [Avisos de terceiros](THIRD-PARTY-NOTICES.md) · [Sestrem Labs](https://sestremlabs.com.br/)
