// ouvido.js: the models run apart, so that the screen does not freeze. One task at a time, in the
// order they arrive.

import type { Reply, Request, TaskName, Tasks } from './messages';
import type { Ort } from './ort-types';
import { openPlaceModel } from './place-model';

let placeModel: Awaited<ReturnType<typeof openPlaceModel>>;

const tasks: { [Name in TaskName]: (data: Tasks[Name]['data']) => Promise<Tasks[Name]['value']> } =
  {
    async open({ ortUrl, wasmUrl, modelUrl, mapped, total }) {
      // The shared file of the current app, loaded by its address: the bundler must leave it alone.
      const ort = (await import(/* turbopackIgnore: true */ ortUrl)) as Ort;
      ort.env.wasm.wasmPaths = { wasm: wasmUrl };
      ort.env.wasm.numThreads = self.crossOriginIsolated
        ? Math.min(4, navigator.hardwareConcurrency || 1)
        : 1;
      ort.env.logLevel = 'error';
      const response = await fetch(modelUrl);
      if (!response.ok) {
        throw new Error(`não consegui baixar modelo/lugar.onnx (${response.status})`);
      }
      const model = new Uint8Array(await response.arrayBuffer());
      placeModel = await openPlaceModel(ort, { model, mapped, total });
      return null;
    },
    chances: (at) => placeModel(at),
  };

let queue = Promise.resolve();

self.onmessage = ({ data: { id, task, data } }: MessageEvent<Request>) => {
  queue = queue.then(async () => {
    let reply: Reply;
    try {
      // The compiler cannot tie the name of a task to its data: Request already did.
      const run = tasks[task] as (input: typeof data) => Promise<unknown>;
      reply = { id, value: await run(data) };
    } catch (error) {
      reply = { id, error: String((error as Error)?.message || error) };
    }
    self.postMessage(reply);
  });
};
