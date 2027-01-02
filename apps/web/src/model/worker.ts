// ouvido.js: the models run apart, so that the screen does not freeze. One task at a time, in the
// order they arrive.

import type { Reply, Request, TaskName, Tasks } from './messages';
import type { Ort } from './ort-types';
import { openPlaceModel } from './place-model';
import { openSongModel, type SongModel } from './song-model';

// The size of the three files together, as iniciar() of app.js says it.
const FILES_SIZE = 34e6;

let placeModel: Awaited<ReturnType<typeof openPlaceModel>>;
let songModel: SongModel;

/** baixar(): downloads a file, telling how much arrived. */
async function download(url: string, arrived: (bytes: number) => void): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    const name = url.slice(url.lastIndexOf('/modelo/') + 1);
    throw new Error(`não consegui baixar ${name} (${response.status})`);
  }
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    parts.push(value);
    size += value.length;
    arrived(value.length);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

const tasks: { [Name in TaskName]: (data: Tasks[Name]['data']) => Promise<Tasks[Name]['value']> } =
  {
    async open({ ortUrl, wasmUrl, songUrl, placeUrl, headUrl, mapped, info, assembly }) {
      // The shared file of the current app, loaded by its address: the bundler must leave it alone.
      const ort = (await import(/* turbopackIgnore: true */ ortUrl)) as Ort;
      ort.env.wasm.wasmPaths = { wasm: wasmUrl };
      ort.env.wasm.numThreads = self.crossOriginIsolated
        ? Math.min(4, navigator.hardwareConcurrency || 1)
        : 1;
      ort.env.logLevel = 'error';
      let done = 0;
      const arrived = (bytes: number) => {
        done += bytes;
        const reply: Reply = { progress: Math.min(1, done / FILES_SIZE) };
        self.postMessage(reply);
      };
      const [song, place, head] = await Promise.all(
        [songUrl, placeUrl, headUrl].map((url) => download(url, arrived)),
      );
      songModel = await openSongModel(ort, {
        model: song as Uint8Array,
        head: head as Uint8Array,
        info,
        assembly,
      });
      placeModel = await openPlaceModel(ort, {
        model: place as Uint8Array,
        mapped,
        total: assembly.total,
      });
      return null;
    },
    chances: (at) => placeModel(at),
    listen: ({ sound, withSummary }) => songModel.listen(sound, withSummary),
    async assemble({ total, taught }) {
      songModel.assemble(total, taught);
      return null;
    },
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
