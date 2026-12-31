# Processo de desenvolvimento do Coaxo

**Obrigatório em todo desenvolvimento.** Vale para pessoas e para agentes (os programas de IA que trabalham no projeto).

## Quem é quem

| Papel | Quem |
| --- | --- |
| Arthur | decide as questões de produto |
| Humano que valida | a pessoa que lê a spec e libera a implementação |
| Coordenador (Webbe) | distribui o trabalho e leva dúvidas e respostas entre os agentes |
| Agente da spec | escreve a spec e responde às dúvidas sobre ela |
| Executores | implementam (Sonnet 5.6) |
| Revisores | dois agentes em Opus 5.6 que **não** implementaram a tarefa |
| Bajado | bot que gera imagens, a pedido do coordenador |

Na biologia, quem decide é a pesquisadora (veja o `CLAUDE.md`).

**Spec** (especificação) é o documento que diz o que será feito e como, antes de fazer.

## O fluxo

```
 1. Spec (.md e spec.html; correção ou mudança pequena: só .md curto)
        │
 2. Um humano valida ── não validou ──► volta para o passo 1
        │ validou
 3. Implementação, em paralelo quando der ◄── dúvidas e respostas pelo coordenador
        │
 4. Revisão: 2 OKs ── faltou OK ──► volta para o passo 3 (no máximo 5 tentativas)
        │                               passou de 5: avisar o Arthur
 5. QA humano e feedbacks   (ainda no backlog)
        │
 6. Abrir o PR              (ainda no backlog)
        │
 7. CI/CD                   (ainda no backlog)
```

## 1. Toda feature tem spec

Nenhuma feature (funcionalidade) começa sem spec escrita.

**Correção de defeito e mudança pequena** têm só uma spec curta, em `.md`, **sem `spec.html`**. Ela fica na mesma pasta das outras e usa o modelo do `spec.md`, resumido.

## 2. São duas specs

Vale para features. Correção e mudança pequena têm só o `.md` (passo 1).

| Arquivo | Para quem | Como é | Quem escreve |
| --- | --- | --- | --- |
| `spec.md` | agentes | detalhada e técnica | Opus 5.6 |
| `spec.html` | pessoas | resumo, com diagramas, gráficos, imagens ou o que for preciso | Sonnet 5.6 |

- **O `spec.md` é a fonte da verdade.** O `spec.html` é gerado a partir dele. Se os dois discordarem, vale o `.md`.
- Mudança se faz no `.md`, e o HTML é gerado de novo. Não se edita só o HTML.
- Imagens geradas são pedidas ao bot Bajado, pelo coordenador.

### Onde ficam

```
docs/specs/AAAA-MM-DD-nome-curto/
  spec.md
  spec.html
  imagens/      (se houver)
```

`AAAA-MM-DD` é a data em que a spec começou. Este lugar vale no lugar de `docs/superpowers/specs/`; o documento que já está lá fica como registro. O repositório é público: nada de senhas, dados pessoais ou caminhos do computador de alguém.

### Modelo do `spec.md`

```markdown
# <nome da feature>

Situação: em escrita | aguardando validação | validada | implementada
Validada por: <nome> em <data>

## Objetivo
O que é, para quem e por quê.

## Fora do escopo
O que não será feito.

## Comportamento esperado
O que a pessoa vê e faz, inclusive os casos de erro.

## Desenho técnico
Arquivos, componentes, dados e decisões.

## Partes e contratos
| Parte | O que entrega | Contrato (o que recebe e o que devolve) | Depende de |
| --- | --- | --- | --- |

## Testes e critérios de aceite
Como saber que funcionou e que está pronto.

## Riscos e cuidados

## Dúvidas e respostas
Data, pergunta, resposta e quem decidiu.
```

### Modelo do `spec.html`

Um arquivo só, que abre no navegador sem depender de nada de fora (as imagens podem ficar em `imagens/`). Em linguagem simples, nesta ordem:

1. Em uma frase: o que muda para quem usa.
2. Por que fazer.
3. Como vai funcionar, com um diagrama ou desenho das telas.
4. O que fica de fora.
5. Riscos.
6. O que a pessoa precisa decidir ou conferir para validar.

## 3. Um humano valida

Sem validação humana, **nada é implementado**. A validação é anotada no `spec.md` (quem e quando).

## 4. Implementação

- Com Sonnet 5.6.
- Paralelize o possível (back, front, testes, infraestrutura), porque em teoria tudo já está definido na spec.
- **Só paralelize partes cujo contrato a spec definiu.** Parte sem contrato espera.

## 5. Dúvidas

1. O executor não adivinha: leva a dúvida ao coordenador (Webbe).
2. O coordenador passa a dúvida ao agente que fez a spec, que responde.
3. A resposta é alinhada com os outros executores, pelo coordenador.
4. **Decisão de produto vai ao Arthur.**
5. A resposta é anotada no `spec.md`; se mudar o que está escrito, atualize o texto e gere o `spec.html` de novo (quando houver).
6. **Se a dúvida mudar a spec,** um humano precisa validar de novo **só quando mudar o comportamento ou o escopo**.

## 6. Revisão

A tarefa só termina com **2 OKs**, de dois agentes em Opus 5.6 que não implementaram:

| OK | Pergunta |
| --- | --- |
| Funcionalidade | Faz o que a spec pede, do jeito que a pessoa usa? |
| Implementação | O código e os testes estão corretos e seguem a spec? |

São **no máximo 5 tentativas**. Uma tentativa é **uma rodada de correção seguida de revisão**. Se não conseguir os 2 OKs, **comunique o Arthur**.

**Se o código mudar depois de um OK,** repete-se só o OK do revisor afetado pela mudança.

## 7. Depois da revisão (ainda no backlog)

Estas etapas fazem parte do processo, mas **ainda não foram definidas**. Estão em [`BACKLOG.md`](BACKLOG.md), seção 7.

- **QA humano e feedbacks** (ainda no backlog): uma pessoa testa e devolve o que achou.
- **Abrir o PR** (ainda no backlog), depois do QA. PR é o pedido para juntar a mudança ao projeto.
- **CI/CD** (ainda no backlog): testes e publicação automáticos.

## Pendências deste processo

- **Regras de estilo de código:** ainda serão definidas, **antes de migrar funcionalidades** para o app novo. Até lá, este documento não traz nenhuma.
