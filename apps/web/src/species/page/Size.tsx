// "Tamanho": a 3D model of the group, in the measure of the species, beside a ruler and a coin.

import controls from '@/styles/controls.module.css';
import { Viewer3d } from '@/viewer3d/Viewer3d';
import type { Dossier } from '../dossier';
import { Block } from './Block';
import type { sizes } from './sizes';
import styles from './species-page.module.css';

export function Size({ size, dossier }: { size: ReturnType<typeof sizes>; dossier: Dossier }) {
  const { group, measures, sources, larger, model, label } = size;
  return (
    <Block title="Tamanho" keys={sources} sources={dossier.sources}>
      {measures.length ? (
        <>
          <Viewer3d
            mark="escala"
            label={label}
            items={measures.map(({ mm, sings }) => ({ name: group, mm, sings }))}
            scale
            turn={0.12}
            tilt={0.42}
            size={measures.length > 1 ? 'pair' : 'scale'}
            whenNear={500}
          />
          <div className={`${styles.labels} rotulos`}>
            {measures.map((measure) => (
              <span key={measure.name}>
                {measure.name}
                <b>{measure.text}</b>
              </span>
            ))}
            <span>
              Moeda de R$ 1<b>{'27 mm'}</b>
            </span>
          </div>
          <p className={`${controls.soft} suave`}>
            {`Medida do focinho ao fim do corpo, sem as pernas. O tamanho é o da espécie; o modelo é ${model}, e a cor e o jeito não são os dela.`}
          </p>
          {larger && <p>{larger}</p>}
        </>
      ) : (
        <p>Não achei uma medida confiável desta espécie.</p>
      )}
    </Block>
  );
}
