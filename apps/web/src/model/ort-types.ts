// The little of onnxruntime-web the app uses, typed by hand: the library itself is the file in
// vendor/ort/, shared with the current app, and there is no package for it here.

export type OrtTensor = { readonly data: ArrayLike<number> };

export type OrtSession = {
  run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>;
};

export type Ort = {
  env: {
    wasm: { wasmPaths?: { wasm: string }; wasmBinary?: Uint8Array; numThreads?: number };
    logLevel?: 'error';
  };
  InferenceSession: {
    create(model: Uint8Array, options: object): Promise<OrtSession>;
  };
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => OrtTensor;
};
