# Coaxo

Um app livre, de graça e sem anúncios, que diz que sapo, rã ou perereca está cantando, ou é o da foto. Tudo acontece no seu celular, sem internet: o som e as fotos não saem dele.

- **Pelo canto:** 2.013 espécies do mundo todo, 525 delas do Brasil. Destas, 652 foram aprendidas com 10 ou mais amostras; as outras aparecem como "em teste". Com 150 delas, aprendidas com uma gravação só, o app nunca passa de "talvez".
- **Pela foto:** 2.335 espécies, 589 do Brasil.
- **Pelo canto ou pela foto:** 2.904 espécies, 696 do Brasil.
- **Cada resposta vem com uma porcentagem** e uma frase: muito provável, provável, talvez ou pouco provável. Uma bolinha laranja avisa que a espécie é incomum no lugar; uma vermelha, que é rara ali.

## O que mudou nesta versão

- **Cara nova.** A mata de noite, vista com uma lanterna. Uma perereca espera na bromélia da primeira tela: toque nela para ouvir. Cada espécie que entra no seu álbum acende mais um par de olhos na mata.
- **Foto.** O app reconhece 2.335 espécies (eram 1.713). O treino foi refeito com 97 mil fotos, 32 mil a mais do que antes, todas recortadas no bicho e mais nítidas. Nas mesmas fotos de prova, a primeira resposta certa foi de 71% para 73% no Brasil e de 54% para 72% no mundo. Bichos e coisas que não são anuros enganam o app pela metade das vezes de antes.
- **Canto.** O app aprendeu com os áudios do sapo18_1 (33 dos 34 serviram) e com mais 19 gravações publicadas com artigos científicos. São 304 espécies ensinadas aqui, além do que o modelo aberto já sabia.
- **Luz vermelha.** Em Ajustes, você deixa a tela toda vermelha, para os seus olhos não perderem o costume do escuro no campo.
- **No computador,** as telas agora aproveitam a largura da janela.
- **Quantas espécies ele reconhece** aparece em Ajustes, com a conta do país em que você está.
- **Onde foi parar o resto:** "Abrir uma gravação", "Conferir um nome", "Ensinar um canto" e "Ouvir um exemplo" ficam no botão **Mais** da primeira tela.

## O quanto dá para confiar

- **Canto, no campo do Brasil:** em gravações de dias que ele nunca tinha ouvido, reconheceu 84% das espécies marcadas por especialistas. Longe dos lugares em que treinou, acerta menos: na Colômbia, 39%.
- **Foto:** em fotos de pessoas que o treino nunca viu, a primeira resposta estava certa em 72% das vezes, contando com o lugar, e a espécie certa estava entre as três primeiras em 87%. No Brasil, 73% e 88%. Muitos anuros parecidos só se separam pelo canto: gravar e fotografar juntos é o mais seguro.
- **Porcentagem:** quando o app disse "muito provável" numa gravação de prova, acertou 96% das vezes; "provável", 85%; "talvez", 70%.

## Já tinha a versão anterior?

Baixe o `coaxo.zip` novo e repita só o passo 4 abaixo. Ele troca os arquivos do app e não apaga suas gravações. Se você já tinha ensinado espécies pelo computador, peça depois ao Claude: "Traga a base de cantos e refaça o treino."

## Primeira vez (uns 10 minutos)

1. No menu Iniciar do Windows, abra o **Ubuntu**. Se for a primeira vez, ele pede para criar um nome de usuário e uma senha. A senha não aparece na tela enquanto você digita: é normal.
2. Instale o Claude Code (se você digitar `claude` e ele abrir, já está instalado: feche com Ctrl+C duas vezes e pule para o passo 4). Copie a linha abaixo, clique com o botão direito dentro da janela do Ubuntu para colar e aperte Enter.

   ```
   curl -fsSL https://claude.ai/install.sh | bash
   ```

3. Feche a janela do Ubuntu e abra de novo.
4. Com o arquivo `coaxo.zip` na pasta Downloads do Windows, cole:

   ```
   cd ~ && python3 -m zipfile -e "$(ls -t /mnt/c/Users/*/Downloads/coaxo*.zip | grep -v base | head -1)" . && cd coaxo && claude
   ```

5. O Claude Code vai abrir o navegador para você entrar na sua conta. Se ele perguntar se você confia nesta pasta, responda que sim. Depois, escreva para ele:

   > Ligue o app para eu testar.

Antes de rodar um comando ou mudar um arquivo, o Claude Code mostra o que vai fazer e pede sua permissão. Leia, e pergunte "o que isso faz?" sempre que quiser. As regras deste projeto, incluindo que você está começando do zero, já estão no arquivo `CLAUDE.md`, que ele lê sozinho.

## Todo dia

Abra o Ubuntu e cole `cd ~/coaxo && claude`. Daí em diante é conversa. Alguns pedidos que funcionam:

- "Ligue o app."
- "Quero o app no meu celular."
- "Baixei uns cantos do Xeno-canto. Confira, junte à base e refaça o treino."
- "Tenho uns áudios de vídeos com o nome do bicho. Confira se são verdade."
- "Baixei do app o que ensinei no celular. Junte para todo mundo."
- "Isso não funcionou, volta como estava antes."

## Ensinar um canto pelo celular

1. No app, toque em **Mais**, depois em **Ensinar um canto**, e escolha a espécie.
2. Diga de onde vem o som: seu, ou de outra pessoa que autorizou. No YouTube, o filtro de busca "Creative Commons" mostra vídeos que já podem ser usados, com crédito. Para os outros, o botão "Pedir autorização" traz a mensagem pronta.
3. Deixe o app ouvir uns 20 segundos de canto. Ele confere se o nome combina antes de aprender.
4. Com 3 gravações diferentes ele treina ali mesmo, testa a si próprio e conta se aprendeu.

O que você ensina fica só no seu celular. Para ir para todos: Ajustes, "O que eu ensinei", "Baixar o que ensinei". Ponha o arquivo na pasta `coaxo/dados/aprendido` do computador e peça ao Claude para juntar.

## Treinar mais no computador (opcional)

O app já vem treinado. Para ensinar mais cantos sem perder o que ele aprendeu, traga antes a base de cantos: baixe o `coaxo-base.zip` e cole no Ubuntu:

```
cd ~/coaxo && python3 -m zipfile -e "$(ls -t /mnt/c/Users/*/Downloads/coaxo-base*.zip | head -1)" dados
```

O arquivo `dados/cantos_para_baixar.md` diz onde estão os cantos que ainda faltam: o pedido pronto para a Fonoteca da Unicamp e o e-mail para a Sapoteca do INPA. Do Xeno-canto já veio tudo o que ajudava. Ponha os arquivos em `coaxo/dados/minhas_gravacoes`, sem mudar o nome, e peça ao Claude para conferir e juntar.

## Só para ligar o app, sem o Claude

```
cd ~/coaxo && bash iniciar.sh
```

## Se algo der errado

- **`curl: command not found`**: cole `sudo apt update && sudo apt install -y curl`, digite a sua senha do Ubuntu e repita o passo 2.
- **`claude: command not found`**: feche e abra o Ubuntu de novo. Se continuar, cole a mensagem inteira na conversa do Claude.
- **A página não abre**: veja se a janela do Ubuntu com o app ligado continua aberta.
- **O microfone não abre**: clique no cadeado ao lado do endereço, no navegador, e libere o microfone.
- **`No such file or directory` no passo 4**: o `coaxo.zip` não está em Downloads. Baixe de novo e repita.

## Licença

O código do Coaxo é livre, sob a GNU GPL versão 3 (arquivo `LICENSE`): qualquer pessoa pode usar, estudar, mudar e redistribuir, desde que as versões modificadas continuem livres, com a mesma licença.

A GPL vale só para o código. As fotos, os cantos, as fichas das espécies e o modelo têm as licenças dos seus autores, listadas ao lado de cada um e em `app/dados/LEIA.txt` e `app/modelo/LEIA.txt`. Muitas são de uso não comercial (CC BY-NC).
