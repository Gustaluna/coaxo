// The sheet of "Mais" (app.js): the other ways to use the app.

import controls from '@/styles/controls.module.css';

const ITEMS = [
  ['abrir-arquivo', 'Abrir uma gravação', 'um arquivo de som que você já tem'],
  ['conferir', 'Conferir um nome', 'o vídeo diz “sapo cururu cantando”. Será mesmo?'],
  ['ensinar', 'Ensinar um canto', 'para o app aprender um que ele ainda não conhece'],
  ['ouvir-exemplo', 'Ouvir um exemplo', 'veja o app trabalhar com um canto de verdade'],
  ['ver-grupos', 'Sapo, rã ou perereca?', 'as diferenças, em 3D, e a história deles'],
] as const;

export type MoreChoice = (typeof ITEMS)[number][0];

export function MoreSheet({ choose }: { choose(choice: MoreChoice): void }) {
  return (
    <>
      <h2>O que mais dá para fazer</h2>
      <ul className={`${controls.list} lista`}>
        {ITEMS.map(([id, name, text]) => (
          <li key={id}>
            <button
              type="button"
              className={`${controls.card} cartao`}
              id={id}
              onClick={() => choose(id)}
            >
              <span className={`${controls.name} nome`}>{name}</span>
              <span className={`${controls.subtitle} sub`}>{text}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
