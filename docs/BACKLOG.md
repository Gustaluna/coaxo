# Backlog do Coaxo

Primeira versão: a lista do que há para fazer ou conferir. A organização será revista depois. O item 1 (migração) tem prioridade máxima; os demais não estão em ordem de fila. Não há prazos.

Base: [`estado-atual.html`](estado-atual.html) (retrato de 30/12/2026, commit `afcbce9`, anterior à mudança de pastas: o que lá é `app/` hoje é `apps/legacy/`), `CLAUDE.md` e `apps/fabrica/dados/cantos_para_baixar.md`.

Grupos: [migração (prioridade máxima)](#1-migração-lado-a-lado-prioridade-máxima) · [riscos e lacunas](#2-riscos-e-lacunas) · [inconsistências](#3-inconsistências-entre-textos-e-código) · [números de qualidade](#4-ressalvas-sobre-os-números-de-qualidade) · [não verificado](#5-o-que-ainda-não-foi-verificado) · [pendências do projeto](#6-pendências-já-registradas-no-projeto) · [processo de desenvolvimento](#7-processo-de-desenvolvimento-de-novas-funcionalidades)

Palavras usadas aqui: **deploy** é publicar o app; **cache** é a cópia de arquivos guardada no aparelho; **IndexedDB** é o banco de dados do navegador; **CI** são as tarefas automáticas do GitHub; **service worker** (`sw.js`) é o programa do navegador que faz o app abrir sem internet.

## 1. Migração lado a lado (prioridade máxima)

**Situação:** caminho decidido por Arthur. **Passos 1 e 2 feitos** e juntados em `por-ordem-na-casa` (falta ir para a `main`): o site atual foi para `apps/legacy/` e a fábrica para `apps/fabrica/`. A [spec do site novo](specs/2026-12-31-site-novo/spec.md) foi validada por Arthur em 31/12/2026. A entrega E1 (base do app em `apps/web` e publicação dos dois) está escrita no ramo `feat/site-novo-e1`: **falta a revisão, o PR e publicar.** O app novo ainda é só uma página "em construção"; as funcionalidades começam na E2.

### A decisão

- O site atual vai para `apps/legacy` e **continua em `/coaxo/`**.
- O app novo, em Next.js (exportado como site estático, no GitHub Pages), fica em `apps/web` e é publicado em **`/coaxo/novo/`**.
- O app novo recebe **uma funcionalidade por vez**.
- Quando o novo fizer tudo o que o atual faz, **os dois trocam de lugar**.

Alternativas descartadas:
- reescrever tudo e trocar de uma vez;
- substituir tela por tela no mesmo endereço.

### Problema, por que importa e arquivos

- **Problema:** passar o app para Next.js sem tirar do ar nem mudar o que as pessoas usam hoje.
- **Por que importa:** o site está no ar, e o álbum e os registros de cada pessoa só existem no navegador dela.
- **Arquivos:** `apps/legacy/`, `apps/web/`, `apps/README.md`, `.github/workflows/publicar.yml`, `apps/legacy/sw.js`, `apps/legacy/gravacoes.js`, `docs/superpowers/specs/2026-12-30-monorepo-design.md`.

### Partes

1. **Monorepo, passo 1 (feito):** site atual em `apps/legacy`, publicado como antes em `/coaxo/`.
2. **Monorepo, passo 2 (feito):** a fábrica (`dados/` e `treino/`) virou o app `apps/fabrica`, com código, testes e dependências próprios.
3. **App novo:** as funcionalidades passam para `apps/web`, uma por vez.
4. **Troca de lugar:** só quando o novo fizer tudo o que o atual faz.

**Feito quando:** o app novo faz tudo o que o atual faz, inclusive sem internet, ocupa o lugar dele e ninguém perdeu dados.

### Cuidados

Os marcados com (observação) são análise de quem escreveu o backlog, não decisão.

- **Os dois saem da mesma publicação.** `publicar.yml` monta `/coaxo/` e `/coaxo/novo/` juntos; um defeito no app novo segura também uma correção do atual. Saída: reverter o PR do app novo.
- **`/coaxo/novo` sem a barra no fim** não abre para quem já usou o app atual, até a E1b. Divulgar sempre com a barra.
- **O `sw.js` do legado apaga outros caches da mesma origem** (mesmo endereço `gustaluna.github.io`). O R8 é corrigido na entrega E1b da spec do site novo (versão 10.3 do legado); até lá, o app novo não cria cache.
- **(observação) `/coaxo/novo/` fica dentro do alcance do service worker do legado,** que vale para tudo abaixo de `/coaxo/`. Ele pode interceptar os arquivos do app novo.
- **Os dados da pessoa ficam no navegador, e o app novo deve aproveitá-los.** São o banco IndexedDB `coaxo` (versão 3, em `apps/legacy/gravacoes.js`) e os caches. Nunca apagar o que já está guardado.
- **(observação) Os dois endereços têm a mesma origem,** então o app novo consegue ler o mesmo banco. Mudar de domínio quebraria isso.
- **(observação) Se o app novo aumentar a versão do banco,** o legado, que abre a versão 3, deixa de conseguir abri-lo. Os dois precisam conviver.
- **(observação) A troca de lugar precisa de plano próprio:** quem já instalou o app no celular aponta para `/coaxo/`. O endereço do legado depois da troca ainda não foi definido.
- Exportar o álbum (R1) vem antes de o app novo gravar no álbum ou nos registros, e o app novo importa esse arquivo na entrega E7b da spec do site novo. Ver a decisão SN-4 dela.

## 2. Riscos e lacunas

### R1. O que a pessoa guarda não tem cópia de segurança
- **Situação:** retomado por Arthur em 31/12/2026. Exportar, no site atual (versão 10.2; sempre tudo; botão em Ajustes e no fim do Álbum; publicada sem teste em iPhone e Android, por decisão dele), tem a [própria spec](https://github.com/Gustaluna/coaxo/blob/spec/exportar-album/docs/specs/2026-12-31-exportar-album/spec.md), aguardando validação. Importar fica no app novo, na entrega E7b da [spec do site novo](specs/2026-12-31-site-novo/spec.md).
- **Problema:** álbum e registros ficam só no navegador. Dá para baixar um áudio, uma foto ou "o que ensinei", mas não se achou como salvar e restaurar tudo, nem pedido de armazenamento permanente.
- **Por que importa:** limpeza do navegador ou falta de espaço pode apagar os encontros da pessoa.
- **Arquivos:** `apps/legacy/gravacoes.js`, `apps/legacy/registro.js`, `apps/legacy/ensino.js`, `apps/legacy/album.js`.
- **Feito quando:** a pessoa consegue salvar tudo num arquivo e restaurar em outro aparelho ou depois de uma limpeza, e isso foi testado.

### R2. A base de treino fica fora do repositório
- **Problema:** ela vem em `coaxo-base.zip`, e os textos não dizem onde obtê-lo.
- **Por que importa:** treinar sem a base apaga o que foi aprendido antes com as gravações antigas.
- **Arquivos:** `CLAUDE.md`, `LEIA-ME.md`, `.gitignore`, `apps/fabrica/treino/ensinar.py`.
- **Feito quando:** está escrito onde o zip fica guardado, quem tem cópia e como obtê-lo, sem publicar os sons (o `CLAUDE.md` proíbe publicar `apps/fabrica/dados/base_anuros/`).

### R3. Crédito das fotos usadas no treino
- **Problema:** a lista com autor e licença das 134.682 fotos está só dentro do `coaxo-base.zip`, não no site.
- **Por que importa:** várias licenças pedem o nome do autor. Não se sabe se isso basta (não é um parecer jurídico).
- **Arquivos:** `apps/legacy/modelo/LEIA.txt`, `apps/fabrica/treino/olho/LEIA.txt`.
- **Feito quando:** alguém conferiu o que as licenças exigem e, se preciso, a lista está acessível a quem usa o app.

### R4. Limite de tráfego da hospedagem
- **Problema:** o GitHub Pages dá 100 GB por mês, e cada pessoa nova baixa uns 60 MB (mais 12 MB na primeira foto).
- **Por que importa:** é algo como 1.600 pessoas novas por mês (conta aproximada).
- **Arquivos:** `CLAUDE.md`, `apps/legacy/sw.js`, `apps/legacy/modelo/`, `apps/legacy/fotos/`.
- **Feito quando:** há um jeito de acompanhar o uso e uma decisão sobre o que fazer se chegar perto do limite.

### R5. Repositório pesado
- **Problema:** cerca de 150 MB já compactados em dois dias, e cada novo treino guarda outra cópia dos modelos na história.
- **Por que importa:** baixar o projeto fica cada vez mais lento.
- **Arquivos:** `apps/legacy/modelo/`, `apps/legacy/cantos/`, `apps/legacy/fotos/`.
- **Feito quando:** há uma decisão sobre como guardar os arquivos grandes.

### R6. Programas auxiliares sem versão fixa
- **Problema:** `requirements.txt` lista só três pacotes, sem versões; os outros estão citados nos textos; só o app novo tem `package.json` com versões fixas (`apps/web/`).
- **Por que importa:** um treino ou teste que funciona hoje pode parar de funcionar.
- **Arquivos:** `apps/fabrica/requirements.txt`, `apps/fabrica/treino/olho/LEIA.txt`, `CLAUDE.md`, `testes/testar_app.mjs`.
- **Feito quando:** um computador novo consegue instalar tudo, com versões anotadas, e rodar os testes.

### R7. Acerto desigual
- **Problema:** 1.372 das 2.027 espécies reconhecidas pelo canto estão "em teste". O acerto cai longe dos lugares de treino (Colômbia 39 e Austrália 55 de cada 100). Na foto, espécies com poucas fotos acertam menos.
- **Por que importa:** quem está nesses casos recebe mais respostas erradas ou nenhuma.
- **Arquivos:** `apps/legacy/modelo/especies.json`, `apps/legacy/modelo/extra.json`, `CLAUDE.md`.
- **Feito quando:** há novas gravações e fotos para as espécies fracas, e as provas foram refeitas e anotadas. Ver as pendências P1 a P11.

### R8. A atualização apaga outros caches do mesmo endereço
- **Situação:** confirmado em teste. Arthur decidiu (31/12/2026) não corrigir na versão de exportar. A correção é a entrega E1b da [spec do site novo](specs/2026-12-31-site-novo/spec.md): versão 10.3 do site atual, com `CACHE` novo, logo depois da E1. Bloqueia a E6 (sem internet) e, por ela, a E8 em diante.
- **Problema:** ao atualizar, o `sw.js` apaga todos os caches de `gustaluna.github.io` que não sejam os dois atuais do Coaxo.
- **Por que importa:** outro app publicado no mesmo endereço, inclusive um Coaxo novo, pode perder o que guardou.
- **Arquivos:** `apps/legacy/sw.js`.
- **Feito quando:** o `sw.js` só apaga caches antigos do próprio Coaxo antigo.

### R9. Versão mudada à mão
- **Problema:** `CACHE` e `VERSAO` são mudados separadamente e nada confere. Hoje estão coerentes.
- **Por que importa:** se esquecer, o celular continua com o arquivo velho.
- **Arquivos:** `apps/legacy/sw.js`, `apps/legacy/app.js`.
- **Feito quando:** um lugar só define a versão, ou uma verificação acusa a diferença.

### R10. Não há procedimento escrito para voltar atrás
- **Problema:** não há etiquetas (tags), "releases" nem passo a passo para desfazer uma publicação com defeito.
- **Por que importa:** na hora do problema, é preciso saber para qual versão voltar e como fazer o celular pegá-la.
- **Arquivos:** `.github/workflows/publicar.yml`, `apps/legacy/sw.js`, `CLAUDE.md`.
- **Feito quando:** o procedimento está escrito, incluindo o nome novo de `CACHE`.

## 3. Inconsistências entre textos e código

### I1. "Destas, 655" no `LEIA-ME.md`
- **Problema:** o texto diz "525 delas do Brasil. Destas, 655 foram aprendidas com 10 ou mais amostras". Os 655 são do total mundial; no Brasil são cerca de 177.
- **Por que importa:** a frase é impossível e confunde quem lê.
- **Arquivos:** `LEIA-ME.md`.
- **Feito quando:** a frase diz de qual total são os 655.

### I2. Instruções só para Windows com Ubuntu
- **Problema:** os textos e o `iniciar.sh` supõem WSL. No Mac, o navegador não deve abrir sozinho e os passos com `sudo apt` não valem.
- **Por que importa:** quem usa outro sistema não consegue seguir.
- **Arquivos:** `iniciar.sh`, `LEIA-ME.md`, `CLAUDE.md`.
- **Feito quando:** o script abre o navegador no Mac, ou os textos dizem o que fazer fora do Windows.

### I3. Instrução de criar o git
- **Problema:** `CLAUDE.md` ainda diz "se ainda não houver git, crie".
- **Por que importa:** instrução velha para os agentes.
- **Arquivos:** `CLAUDE.md`.
- **Feito quando:** o trecho foi atualizado.

### I4. `cerebro.py` fora do mapa
- **Problema:** a tabela "Mapa" do `CLAUDE.md` não lista `apps/fabrica/treino/cerebro.py`, parte central da conta de treino.
- **Por que importa:** quem procura pelo mapa não acha o arquivo.
- **Arquivos:** `CLAUDE.md`, `apps/fabrica/treino/cerebro.py`.
- **Feito quando:** o arquivo está no mapa.

## 4. Ressalvas sobre os números de qualidade

### Q1. "Talvez": 70 ou 66?
- **Problema:** os textos dizem que "talvez" acerta 70 em cada 100. A recontagem deu 66 (100 de 152). "Muito provável" (96) e "provável" (85) bateram.
- **Por que importa:** é a promessa que o app faz a quem usa.
- **Arquivos:** `LEIA-ME.md`, `CLAUDE.md`, `apps/fabrica/treino/medir_confianca.py`, `apps/fabrica/treino/provas_canto.json`.
- **Feito quando:** a diferença está explicada e o texto mostra o número certo.

### Q2. A porcentagem foi ajustada nas mesmas gravações em que foi medida
- **Problema:** `medir_confianca.py` ajusta a fórmula e conta os acertos no mesmo conjunto.
- **Por que importa:** o resultado tende a parecer melhor do que seria com gravações totalmente novas.
- **Arquivos:** `apps/fabrica/treino/medir_confianca.py`.
- **Feito quando:** a medida foi refeita com gravações que não entraram no ajuste.

### Q3. Outra contagem das frases não fecha
- **Problema:** 253 de 257, 247 de 258 e 76 de 83 somam 576 acertos, mais que as 433 anotações das mesmas 425 gravações.
- **Por que importa:** não dá para saber o que esse número conta.
- **Arquivos:** `CLAUDE.md`.
- **Feito quando:** o texto diz o que foi contado, ou o número foi corrigido ou retirado.

### Q4. Os "84% das espécies marcadas" estão um pouco favorecidos
- **Problema:** metade da prova também serviu para ajustar os cortes, e os dias eram novos, mas os 4 lugares não. A frase quer dizer: de 100 vezes em que um especialista anotou uma espécie, o app disse o nome em 84 (com 23 nomes errados no total).
- **Por que importa:** em lugares novos o acerto é menor.
- **Arquivos:** `LEIA-ME.md`, `CLAUDE.md`.
- **Feito quando:** o texto explica o que o número mede e há uma medida com material que não serviu para ajustar nada.

### Q5. O app testado não é o publicado
- **Problema:** as provas usam um app de prova, ensinado sem o material testado. O publicado aprendeu com tudo. Falta medir com gravações novas num celular de verdade.
- **Por que importa:** não se sabe como o app publicado se sai no uso real.
- **Arquivos:** `CLAUDE.md`, `apps/fabrica/treino/avaliar.py`.
- **Feito quando:** há uma medida do app publicado com material novo (ver P8).

### Q6. Faltam detalhes da prova de foto
- **Problema:** não está dito quantas das 8.202 fotos são do Brasil, se o total inclui as que não são de anuro, nem se os acertos por quantidade de fotos contam o lugar.
- **Por que importa:** não dá para saber o tamanho de cada amostra nem comparar os números.
- **Arquivos:** `CLAUDE.md`, `apps/fabrica/treino/olho/montar.py`, `apps/fabrica/treino/olho/medir.py`.
- **Feito quando:** essas três informações estão escritas.

### Q7. Gravações feitas por pessoas: critério não descrito
- **Problema:** para os 77 e 70 de cada 100, não está dito o que contou como acerto nem se as gravações são de celular.
- **Por que importa:** são as provas mais parecidas com o uso comum.
- **Arquivos:** `CLAUDE.md`.
- **Feito quando:** o critério e a origem estão escritos.

### Q8. "5 alarmes falsos em 104"
- **Problema:** na prova da Colômbia, não está dito o que são as 104.
- **Por que importa:** sem isso não se sabe com que frequência o app inventa um sapo.
- **Arquivos:** `CLAUDE.md`.
- **Feito quando:** o texto explica.

### Q9. Foto e canto juntos: duplas montadas
- **Problema:** o resultado (79 para 91) usa fotos e gravações da mesma espécie juntadas para o teste, e o número de duplas não é informado.
- **Por que importa:** no uso real, o bicho fotografado pode não ser o que canta.
- **Arquivos:** `CLAUDE.md`, `apps/legacy/juntar.js`.
- **Feito quando:** o número de duplas está escrito e, se possível, há prova com foto e canto do mesmo momento.

## 5. O que ainda não foi verificado

| Item | Problema | Por que importa | Arquivos | Feito quando |
| --- | --- | --- | --- | --- |
| V1. Site no ar | Só se sabe da publicação pelo GitHub | A página pode ter defeito mesmo com o deploy certo | `apps/legacy/`, `publicar.yml` | O site foi aberto e a versão conferida |
| V2. Teste do app inteiro | **Rodou e passou** na migração, com `CANAL=chromium`; sem isso falha no passo do microfone | É o teste que abre o app de verdade | `testes/testar_app.mjs` | A falha sem `CANAL=chromium` está explicada |
| V3. Teste da conferência | **Feito:** rodou e passou na migração | Prova que título errado não passa | `apps/fabrica/testes/testar_conferencia.py` | Feito |
| V4. Medidas de acerto | Não foram refeitas (só a contagem das frases do canto) | Os textos podem estar desatualizados | `apps/fabrica/treino/` | As provas foram refeitas e comparadas |
| V5. Coleta e treino | Programas não executados; `coaxo-base.zip` não foi visto | Não se sabe se o treino se repete | `apps/fabrica/dados/`, `apps/fabrica/treino/` | Um treino completo foi repetido com a base |
| V6. Biologia, referências e licenças | Não foram auditadas | O projeto promete fonte e crédito corretos | `apps/legacy/dados/`, `apps/fabrica/dados/notas.json` | Uma revisão foi feita e anotada |
| V7. Celular de verdade | Sem teste em aparelho | É onde o app é usado | `apps/legacy/` | Gravação, foto e álbum testados num celular |
| V8. Sem internet na primeira visita | O teste existente recarrega a página antes de desligar a rede | Quem abre uma vez e vai para o mato pode não ter tudo guardado | `apps/legacy/sw.js`, `apps/legacy/ouvido.js` | Testado abrindo uma única vez e desligando a rede |
| V9. Segurança | Só uma busca simples por chaves e senhas | O repositório é público e o app mostra textos vindos de fora | `apps/legacy/` | Uma revisão de segurança foi feita |

## 6. Pendências já registradas no projeto

Os pedidos de gravação quem faz é a responsável pelo projeto, não um agente. Os textos prontos estão em `apps/fabrica/dados/cantos_para_baixar.md`.

- **P1. Fonoteca da Unicamp:** primeiro pedido e, depois, o segundo. É o que mais ajuda.
- **P2. Sapoteca do INPA:** pedir autorização.
- **P3. Unesp de Rio Claro:** pedir as gravações de cantos.
- **P4. Fonoteca Zoológica de Madri:** pedir as gravações.
- **P5. Instituto Humboldt:** ver se os arquivos de som voltaram ao ar.
- **P6. Pantanal:** criar conta no Kaggle e ler se as regras deixam usar os sons num app gratuito.
- **P7. Parque Dois Irmãos:** ensinar os quatro anuros que faltam pelo canto, e reforçar os que têm uma gravação só (`CLAUDE.md`, etapa 5).
- **P8. Medir com gravações novas de Pernambuco,** feitas num celular.
- **P9. Juntar o que for ensinado nos celulares** (`CLAUDE.md`, etapa 7).
- **P10. Ajustar os cortes** em `apps/legacy/decisao.js` com o que aparecer (etapa 8).
- **P11. Melhorar a identificação por foto,** onde faltam fotos (etapa 4).
- **P12. Play Store (opcional),** se a responsável quiser; a conta de desenvolvedor é paga (etapa 9).

## 7. Processo de desenvolvimento de novas funcionalidades

Pedido de Arthur. O processo inteiro está em [`PROCESSO.md`](PROCESSO.md). F1 a F3 são as etapas que vêm depois da revisão, nesta ordem, e os detalhes ainda não foram definidos.

- **F1. QA humano e feedbacks:** uma pessoa testa a funcionalidade e devolve o que achou.
- **F2. Abertura do PR depois do QA.**
- **F3. CI/CD:** testes e publicação automáticos. Junta o antigo risco "publicação direta a partir da `main`": hoje um envio para a `main` publica direto, o ramo não tem proteção, não há checagem no PR nem ambiente de teste. A publicação roda `check` e os testes de unidade do app novo, mas não os de navegador nem os de `testes/`. **Arthur aceita isso por enquanto: é melhoria para depois, não urgência.** O que se quer no futuro: os testes rodam antes de publicar e há uma forma de ver a mudança antes de ela ir ao ar. Arquivos: `.github/workflows/publicar.yml`, `testes/`, `apps/fabrica/testes/`.
- **F4. Regras de estilo de código:** **definidas e aprovadas** em [`ESTILO.md`](ESTILO.md). O Biome está configurado em `apps/web/` e roda na publicação. Falta ligar as checagens no PR (F3).
