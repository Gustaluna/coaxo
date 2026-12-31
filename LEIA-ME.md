# Coaxo

Um app livre, de graça e sem anúncios, que diz que sapo, rã ou perereca está cantando, ou é o da foto. Tudo acontece no seu celular, sem internet: o som e as fotos não saem dele.

**Para usar agora:** abra https://gustaluna.github.io/coaxo/ no navegador do celular e, no menu, toque em "Adicionar à tela inicial".

- **Pelo canto:** 2.027 espécies do mundo todo, 525 delas do Brasil. Destas, 655 foram aprendidas com 10 ou mais amostras; as outras aparecem como "em teste". Com 156 delas, aprendidas com uma gravação só, o app nunca passa de "talvez".
- **Pela foto:** 2.521 espécies, 589 do Brasil.
- **Pelo canto ou pela foto:** 3.061 espécies, 696 do Brasil.
- **Cada resposta vem com uma porcentagem** e uma frase: muito provável, provável, talvez ou pouco provável. Uma bolinha laranja avisa que a espécie é incomum no lugar; uma vermelha, que é rara ali.
- **Cada informação vem com a fonte:** artigos e livros, com o link ao lado.

## O que mudou na versão 10

- **A rolagem.** As páginas não travam nem pulam mais quando você desce: álbum, "Por perto", página da espécie e créditos.
- **Página nova: "Sapo, rã ou perereca?"**, na primeira tela. Três modelos em 3D que giram com o dedo, desenhos do disco que gruda, da glândula de veneno e do ninho de espuma, a história dos anuros desde 270 milhões de anos atrás e as famílias de cada grupo. No fim de cada parte, os artigos e livros de onde veio: são 31.
- **O tamanho dos bichos,** na página de cada espécie, agora aparece em 3D, ao lado de uma régua ou de uma moeda.
- **Fontes.** O que o app diz de cada espécie agora vem só de artigos, livros e bases científicas, com o link. O que vinha da Wikipédia saiu ou foi trocado. Entraram os tamanhos de machos e fêmeas de quase 500 espécies.
- **Canto.** O app aprendeu 16 espécies com 190 gravações novas, todas de especialistas: 31 publicadas com artigos científicos, quase todas de Madagascar, e 159 de gravadores deixados no Parque Nacional da Serra do Cipó (Almeida e outros, 2026, Zenodo 23016923). Agora são 2.027 espécies (eram 2.013).
- **Foto.** O app agora reconhece 2.521 espécies (eram 2.335). O treino foi refeito com 135 mil fotos, 38 mil a mais do que antes. Nas mesmas fotos de prova, a primeira resposta certa foi de 73% para 75% no Brasil e de 69% para 72% no mundo. Do Brasil são as mesmas 589 espécies, agora com mais fotos de cada: das outras ainda não há fotos abertas que bastem.
- **Leveza.** O app se ajusta quando o celular é mais lento, e uma versão nova só baixa o que mudou.

## O quanto dá para confiar

- **Canto, no campo do Brasil:** em gravações de dias que ele nunca tinha ouvido, reconheceu 84% das espécies marcadas por especialistas. Longe dos lugares em que treinou, acerta menos: na Colômbia, 39%.
- **Foto:** em fotos de pessoas que o treino nunca viu, a primeira resposta estava certa em 72% das vezes, contando com o lugar, e a espécie certa estava entre as três primeiras em 86%. No Brasil, 75% e 88%. Muitos anuros parecidos só se separam pelo canto: gravar e fotografar juntos é o mais seguro.
- **Porcentagem:** quando o app disse "muito provável" numa gravação de prova, acertou 96% das vezes; "provável", 85%; "talvez", 70%.

## Já tinha a versão anterior?

- **No celular:** abra o app com internet, espere um minuto, feche e abra de novo. No fim dos Ajustes tem de aparecer "Versão 10.1". Seu álbum e seus registros continuam lá.
- **No computador:** cole no Ubuntu `cd ~/coaxo && git pull`. Suas gravações e a base de cantos não são apagadas. Os programas de treino agora ficam em `apps/fabrica`: se você já tinha gravações ou a base no computador, peça ao Claude para passá-las para lá.

## Primeira vez (uns 10 minutos)

1. No menu Iniciar do Windows, abra o **Ubuntu**. Se for a primeira vez, ele pede para criar um nome de usuário e uma senha. A senha não aparece na tela enquanto você digita: é normal.
2. Instale o Claude Code (se você digitar `claude` e ele abrir, já está instalado: feche com Ctrl+C duas vezes e pule para o passo 4). Copie a linha abaixo, clique com o botão direito dentro da janela do Ubuntu para colar e aperte Enter.

   ```
   curl -fsSL https://claude.ai/install.sh | bash
   ```

3. Feche a janela do Ubuntu e abra de novo.
4. Cole:

   ```
   cd ~ && git clone https://github.com/gustaluna/coaxo && cd coaxo && claude
   ```

5. O Claude Code vai abrir o navegador para você entrar na sua conta. Se ele perguntar se você confia nesta pasta, responda que sim. Depois, escreva para ele:

   > Ligue o app para eu testar.

Antes de rodar um comando ou mudar um arquivo, o Claude Code mostra o que vai fazer e pede sua permissão. Leia, e pergunte "o que isso faz?" sempre que quiser. As regras deste projeto, incluindo que você está começando do zero, já estão no arquivo `CLAUDE.md`, que ele lê sozinho.

## Todo dia

Abra o Ubuntu e cole `cd ~/coaxo && claude`. Daí em diante é conversa. Alguns pedidos que funcionam:

- "Ligue o app."
- "Ponha a mudança no ar, para eu ver no celular."
- "Baixei uns cantos do Xeno-canto. Confira, junte à base e refaça o treino."
- "Tenho uns áudios de vídeos com o nome do bicho. Confira se são verdade."
- "Baixei do app o que ensinei no celular. Junte para todo mundo."
- "Isso não funcionou, volta como estava antes."

## Ensinar um canto pelo celular

1. No app, toque em **Mais**, depois em **Ensinar um canto**, e escolha a espécie.
2. Diga de onde vem o som: seu, ou de outra pessoa que autorizou. No YouTube, o filtro de busca "Creative Commons" mostra vídeos que já podem ser usados, com crédito. Para os outros, o botão "Pedir autorização" traz a mensagem pronta.
3. Deixe o app ouvir uns 20 segundos de canto. Ele confere se o nome combina antes de aprender.
4. Com 3 gravações diferentes ele treina ali mesmo, testa a si próprio e conta se aprendeu.

O que você ensina fica só no seu celular. Para ir para todos: Ajustes, "O que eu ensinei", "Baixar o que ensinei". Ponha o arquivo na pasta `coaxo/apps/fabrica/dados/aprendido` do computador e peça ao Claude para juntar.

## Treinar mais no computador (opcional)

O app já vem treinado. Para ensinar mais cantos sem perder o que ele aprendeu, traga antes a base de cantos: baixe o `coaxo-base.zip` e cole no Ubuntu:

```
cd ~/coaxo && python3 -m zipfile -e "$(ls -t /mnt/c/Users/*/Downloads/coaxo-base*.zip | head -1)" apps/fabrica/dados
```

O arquivo `apps/fabrica/dados/cantos_para_baixar.md` diz onde estão os cantos que ainda faltam e traz os pedidos prontos: Fonoteca da Unicamp, Sapoteca do INPA, coleção da Unesp de Rio Claro e Fonoteca Zoológica de Madri. Do Xeno-canto já veio tudo o que ajudava. Ponha os arquivos em `coaxo/apps/fabrica/dados/minhas_gravacoes`, sem mudar o nome, e peça ao Claude para conferir e juntar.

## Só para ligar o app, sem o Claude

```
cd ~/coaxo && bash iniciar.sh
```

## Se algo der errado

- **`curl: command not found`**: cole `sudo apt update && sudo apt install -y curl`, digite a sua senha do Ubuntu e repita o passo 2.
- **`claude: command not found`**: feche e abra o Ubuntu de novo. Se continuar, cole a mensagem inteira na conversa do Claude.
- **A página não abre**: veja se a janela do Ubuntu com o app ligado continua aberta.
- **O microfone não abre**: clique no cadeado ao lado do endereço, no navegador, e libere o microfone.
- **`git: command not found` no passo 4**: cole `sudo apt update && sudo apt install -y git`, digite a sua senha do Ubuntu e repita.

## Licença

O código do Coaxo é livre, sob a GNU GPL versão 3 (arquivo `LICENSE`): qualquer pessoa pode usar, estudar, mudar e redistribuir, desde que as versões modificadas continuem livres, com a mesma licença.

A GPL vale só para o código. As fotos, os cantos, as fichas das espécies e o modelo têm as licenças dos seus autores, listadas ao lado de cada um e em `apps/legacy/dados/LEIA.txt` e `apps/legacy/modelo/LEIA.txt`. Muitas são de uso não comercial (CC BY-NC).
