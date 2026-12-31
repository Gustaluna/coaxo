// cena3d() of bicho3d.js: draws the models with plain WebGL, turns them with the finger or the
// arrows and lights parts of the body. No number here differs from the current app.

// biome-ignore-all lint/correctness/useHookAtTopLevel: g.useProgram is WebGL, not a React hook
import { prefersReducedMotion } from '../lib/reduced-motion';
import {
  clamp,
  disc,
  LIGHT,
  lookAt,
  type Mat4,
  multiply,
  perspective,
  placement,
  rgb,
  sphere,
  type Vec3,
} from './camera';
import { coinDrawing, rulerDrawing } from './floor-drawings';
import { loadModel, type Model, type ModelName, partMask } from './model';
import {
  BALL_VERTEX,
  EYE_FRAGMENT,
  METAL_FRAGMENT,
  METAL_VERTEX,
  PLANE_FRAGMENT,
  PLANE_VERTEX,
  SAC_FRAGMENT,
  SKIN_FRAGMENT,
  SKIN_VERTEX,
} from './shaders';

export type SceneItem = { name: ModelName; mm: number; sings?: boolean };
export type SceneView = { az: number; el: number; middle: Vec3; radius: number };

export type SceneOptions = {
  items: SceneItem[];
  /** Puts the ruler and the coin on the floor. */
  scale?: boolean;
  turn?: number;
  tilt?: number;
  onTurn?: () => void;
  /** The device took the graphics card away from the app. */
  onLost?: () => void;
  /** False when nobody wants this scene anymore; checked before the canvas is touched. */
  isWanted?: () => boolean;
};

export type Scene = {
  /** Lights a part of the body and takes the camera there; -1 clears. */
  highlight(part: number, view?: SceneView): void;
  stop(): void;
};

type Program = {
  program: WebGLProgram;
  uniforms: (name: string) => WebGLUniformLocation | null;
  attribute: (name: string) => number;
};

/** Receives the canvas and what to show, the items with the sizes they have in nature. Resolves to
 * null if the scene stopped being wanted while the models loaded; throws where there is no WebGL. */
export async function createScene(
  canvas: HTMLCanvasElement,
  { items, scale = false, turn = 0.62, tilt = 0.3, onTurn, onLost, isWanted }: SceneOptions,
): Promise<Scene | null> {
  const margin = 1.06;
  const models = await Promise.all(items.map((item) => loadModel(item.name)));
  if (isWanted && !isWanted()) {
    return null;
  }
  const context = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  });
  if (!context) {
    throw new Error('sem WebGL');
  }
  const g: WebGLRenderingContext = context;

  function createProgram(vertex: string, fragment: string): Program {
    const program = g.createProgram() as WebGLProgram;
    for (const [type, source] of [
      [g.VERTEX_SHADER, vertex],
      [g.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = g.createShader(type) as WebGLShader;
      g.shaderSource(shader, source);
      g.compileShader(shader);
      if (!g.getShaderParameter(shader, g.COMPILE_STATUS) && !g.isContextLost()) {
        throw new Error(g.getShaderInfoLog(shader) ?? '');
      }
      g.attachShader(program, shader);
    }
    g.linkProgram(program);
    const locations = new Map<string, WebGLUniformLocation | null>();
    for (let i = 0; i < g.getProgramParameter(program, g.ACTIVE_UNIFORMS); i++) {
      const name = (g.getActiveUniform(program, i) as WebGLActiveInfo).name;
      locations.set(name, g.getUniformLocation(program, name));
    }
    return {
      program,
      uniforms: (name) => locations.get(name) ?? null,
      attribute: (name) => g.getAttribLocation(program, name),
    };
  }

  function createBuffer(data: ArrayBufferView, target: number = g.ARRAY_BUFFER): WebGLBuffer {
    const buffer = g.createBuffer() as WebGLBuffer;
    g.bindBuffer(target, buffer);
    g.bufferData(target, data, g.STATIC_DRAW);
    return buffer;
  }

  function attach(
    program: Program,
    name: string,
    buffer: WebGLBuffer,
    size: number,
    type: number,
    normalized: boolean,
  ): void {
    const location = program.attribute(name);
    if (location < 0) {
      return;
    }
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    g.enableVertexAttribArray(location);
    g.vertexAttribPointer(location, size, type, normalized, 0, 0);
  }

  /** A texture from a canvas, or from two bytes per pixel when the side is given. */
  function createTexture(picture: HTMLCanvasElement | Uint8Array, side?: number): WebGLTexture {
    const texture = g.createTexture() as WebGLTexture;
    g.bindTexture(g.TEXTURE_2D, texture);
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    if (side) {
      g.texImage2D(
        g.TEXTURE_2D,
        0,
        g.LUMINANCE_ALPHA,
        side,
        side,
        0,
        g.LUMINANCE_ALPHA,
        g.UNSIGNED_BYTE,
        picture as Uint8Array,
      );
    } else {
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, picture as HTMLCanvasElement);
    }
    for (const [key, value] of [
      [g.TEXTURE_MIN_FILTER, g.LINEAR],
      [g.TEXTURE_MAG_FILTER, g.LINEAR],
      [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
      [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
    ] as const) {
      g.texParameteri(g.TEXTURE_2D, key, value);
    }
    return texture;
  }

  const programs = {
    skin: createProgram(SKIN_VERTEX, SKIN_FRAGMENT),
    eye: createProgram(BALL_VERTEX, EYE_FRAGMENT),
    sac: createProgram(BALL_VERTEX, SAC_FRAGMENT),
    plane: createProgram(PLANE_VERTEX, PLANE_FRAGMENT),
    metal: scale ? createProgram(METAL_VERTEX, METAL_FRAGMENT) : null,
  };
  const ball = sphere();
  const ballPoints = createBuffer(ball.p);
  const ballTriangles = createBuffer(ball.t, g.ELEMENT_ARRAY_BUFFER);
  const square = createBuffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));

  function upload(model: Model) {
    const light = new Uint8Array(model.pontos * 3);
    for (let i = 0; i < model.pontos; i++) {
      light[i * 3] = model.oclusao[i] as number;
      light[i * 3 + 1] = model.luz[i] as number;
      light[i * 3 + 2] = model.parte[i] as number;
    }
    return {
      pos: createBuffer(model.pos),
      nor: createBuffer(model.nor),
      cor: createBuffer(model.cor),
      luz: createBuffer(light),
      acesa: createBuffer(new Uint8Array(model.pontos)),
      tri: createBuffer(model.tri, g.ELEMENT_ARRAY_BUFFER),
      sombra: createTexture(model.sombra, model.chao),
    };
  }
  const uploaded = new Map<Model, ReturnType<typeof upload>>();
  for (const model of new Set(models)) {
    uploaded.set(model, upload(model));
  }
  const buffersOf = (model: Model) => uploaded.get(model) as ReturnType<typeof upload>;

  // In a row, from left to right, with the coin last and the ruler in front of everyone. The tiny
  // ones climb each on its own coin.
  const largest = Math.max(...items.map((item) => item.mm));
  const coinRadius = 13.5;
  const onCoin = scale && largest <= 14;
  const gap = scale ? (onCoin ? 5 : 0.03 * largest + 3) : 0;
  const inRow = scale || items.length > 1;
  const eachTurns = inRow && !scale;
  const widthOf = (item: SceneItem) => (onCoin ? coinRadius * 2 : item.mm * (inRow ? 1.2 : 1));
  const total =
    items.reduce((sum, item) => sum + widthOf(item) + gap, 0) +
    (scale && !onCoin ? coinRadius * 2 : -gap);
  let x = -total / 2;
  const sideTurn = inRow ? 0.35 : 0;
  const coinHeight = 2;

  let azimuth = turn;
  let elevation = tilt;

  const cast = items.map((item, k) => {
    const center = x + widthOf(item) / 2;
    x += widthOf(item) + gap;
    const z = scale && !onCoin ? -item.mm * 0.02 : 0;
    return {
      ...item,
      model: models[k] as Model,
      x: center,
      matrix: (): Mat4 =>
        placement(
          center,
          z,
          eachTurns ? sideTurn + turn - azimuth : sideTurn,
          item.mm,
          onCoin ? coinHeight : 0,
        ),
    };
  });
  const coins = !scale
    ? []
    : onCoin
      ? cast.map((actor) => ({ x: actor.x, z: 0 }))
      : [{ x: x + coinRadius, z: 4 }];
  const front = onCoin ? coinRadius + 3 : Math.max(largest * 0.6, coinRadius + 6);
  const tape = onCoin ? 9 : Math.max(12.5, total * 0.062);
  const cm = scale ? Math.max(4, Math.ceil(total / 10 + 0.4)) : 0;
  const pictures = scale
    ? { ruler: createTexture(rulerDrawing(cm, tape / 10)), coin: createTexture(coinDrawing()) }
    : null;
  let coinShape: {
    triangles: number;
    points: WebGLBuffer;
    normals: WebGLBuffer;
    index: WebGLBuffer;
  } | null = null;
  if (scale) {
    const shape = disc(coinHeight / coinRadius);
    coinShape = {
      triangles: shape.t.length,
      points: createBuffer(shape.p),
      normals: createBuffer(shape.m),
      index: createBuffer(shape.t, g.ELEMENT_ARRAY_BUFFER),
    };
  }
  const firstMiddle: Vec3 = scale
    ? [0, onCoin ? 1 : largest * 0.14, (front + tape) * (onCoin ? 0.3 : 0.22)]
    : [0, (inRow ? 0.16 : 0.205) * largest, 0];
  const firstRadius = inRow ? Math.max(total / 2 + 1, largest * 0.5) : largest * 0.6;

  type View = { middle: Vec3; radius: number };
  type Pose = View & { az: number; el: number };
  let target: Pose | null = null;
  let view: View = { middle: firstMiddle, radius: firstRadius };
  let start: Pose = { az: azimuth, el: elevation, ...view };
  let startTime = 0;
  let part = -1;
  let glow = 0;
  let wantedGlow = 0;
  let speed = 0;
  let finger: { x: number; y: number; id: number; t: number } | null = null;
  let alive = true;
  let onScreen = false;
  let frame = 0;
  let previous = 0;
  let until = 0;
  let painted = 0;
  let sharpness = Math.min(2, devicePixelRatio || 1);
  let slow = 0;
  let tired = false;
  const born = performance.now();
  const field = 0.46;

  function paintCoin(coin: { x: number; z: number }, eye: Vec3, screen: Mat4): void {
    const program = programs.metal as Program;
    const shape = coinShape as NonNullable<typeof coinShape>;
    g.useProgram(program.program);
    g.uniformMatrix4fv(program.uniforms('uTela'), false, screen);
    g.uniformMatrix4fv(program.uniforms('uLugar'), false, placement(coin.x, coin.z, 0, coinRadius));
    g.uniform3fv(program.uniforms('uOlhar'), eye);
    g.uniform3fv(program.uniforms('uDirLuz'), LIGHT);
    g.uniform1i(program.uniforms('uFig'), 0);
    g.bindTexture(g.TEXTURE_2D, (pictures as NonNullable<typeof pictures>).coin);
    attach(program, 'aPos', shape.points, 3, g.FLOAT, false);
    attach(program, 'aNor', shape.normals, 3, g.FLOAT, false);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, shape.index);
    g.drawElements(g.TRIANGLES, shape.triangles, g.UNSIGNED_SHORT, 0);
  }

  function paint(now: number): void {
    const width = Math.round(canvas.clientWidth * sharpness);
    const height = Math.round(canvas.clientHeight * sharpness);
    if (!width || !height || g.isContextLost()) {
      return;
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const aspect = width / height;
    const opening = Math.min(Math.tan(field / 2), Math.tan(field / 2) * aspect);
    const side = eachTurns ? turn : azimuth;
    const fitted =
      (Math.max(total / 2 / aspect, largest * 0.44) / Math.tan(field / 2)) * 1.02 + largest * 0.55;
    const loose =
      ((view.radius * margin) / Math.sin(Math.atan(opening))) *
      (inRow && aspect > 1.2 ? (1 / Math.min(aspect, 1.35)) * 1.02 : 1);
    const distance = eachTurns ? fitted : inRow && !onCoin ? Math.min(fitted, loose) : loose;
    const c = Math.cos(elevation);
    const eye: Vec3 = [
      view.middle[0] + Math.sin(side) * c * distance,
      Math.max(view.middle[1] + Math.sin(elevation) * distance, 1),
      view.middle[2] + Math.cos(side) * c * distance,
    ];
    const screen = multiply(
      perspective(field, aspect, distance * 0.05, distance * 6),
      lookAt(eye, view.middle),
    );
    g.viewport(0, 0, width, height);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.enable(g.BLEND);

    // The floor: the light of the lantern, the ruler and the shadows.
    const plane = programs.plane;
    g.disable(g.DEPTH_TEST);
    g.useProgram(plane.program);
    attach(plane, 'aPos', square, 2, g.FLOAT, false);
    g.uniformMatrix4fv(plane.uniforms('uTela'), false, screen);
    g.uniform1i(plane.uniforms('uFig'), 0);
    g.uniform1f(plane.uniforms('uAlto'), 0);
    const flat = (
      type: number,
      matrix: Mat4,
      area: [number, number, number, number],
      texture?: WebGLTexture,
    ) => {
      g.uniform1f(plane.uniforms('uTipo'), type);
      g.uniformMatrix4fv(plane.uniforms('uLugar'), false, matrix);
      g.uniform4f(plane.uniforms('uQuadro'), ...area);
      if (texture) {
        g.bindTexture(g.TEXTURE_2D, texture);
      }
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    };
    const shadow = (actor: (typeof cast)[number]) =>
      flat(
        1,
        actor.matrix(),
        [0, 0, actor.model.meio, actor.model.meio],
        buffersOf(actor.model).sombra,
      );
    const still = placement(0, 0, 0, 1);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    const spot = Math.max(firstRadius * 1.32, largest * 0.8);
    flat(0, still, [0, front * 0.1, spot, spot]);
    if (pictures) {
      flat(2, still, [0, front + tape / 2, cm * 5, tape / 2], pictures.ruler);
    }
    g.blendFuncSeparate(g.ZERO, g.SRC_COLOR, g.ZERO, g.ONE);
    for (const coin of coins) {
      flat(3, still, [coin.x + 1.6, coin.z - 1.2, coinRadius + 2.6, coinRadius + 2.6]);
    }
    if (!onCoin) {
      cast.forEach(shadow);
    }
    g.enable(g.DEPTH_TEST);
    g.blendFunc(g.ONE, g.ZERO);
    for (const coin of coins) {
      paintCoin(coin, eye, screen);
    }
    if (onCoin) {
      g.useProgram(plane.program);
      attach(plane, 'aPos', square, 2, g.FLOAT, false);
      g.uniform1f(plane.uniforms('uAlto'), 0.004);
      g.blendFuncSeparate(g.ZERO, g.SRC_COLOR, g.ZERO, g.ONE);
      g.depthMask(false);
      cast.forEach(shadow);
      g.depthMask(true);
      g.blendFunc(g.ONE, g.ZERO);
    }

    for (const actor of cast) {
      const model = actor.model;
      const buffers = buffersOf(model);
      const matrix = actor.matrix();
      const skin = programs.skin;
      g.useProgram(skin.program);
      g.uniformMatrix4fv(skin.uniforms('uTela'), false, screen);
      g.uniformMatrix4fv(skin.uniforms('uLugar'), false, matrix);
      g.uniform3fv(skin.uniforms('uDe'), model.de);
      g.uniform3fv(
        skin.uniforms('uTam'),
        model.ate.map((value, k) => value - (model.de[k] as number)),
      );
      g.uniform3fv(skin.uniforms('uOlhar'), eye);
      g.uniform3fv(skin.uniforms('uDirLuz'), LIGHT);
      g.uniform3fv(skin.uniforms('uPele'), model.pele);
      g.uniform4fv(skin.uniforms('uBoca'), model.boca);
      g.uniform4fv(skin.uniforms('uNarina'), model.narina);
      g.uniform4fv(skin.uniforms('uOuvido'), model.ouvido);
      g.uniform1f(skin.uniforms('uParte'), part);
      g.uniform1f(skin.uniforms('uAceso'), glow);
      g.uniform3f(skin.uniforms('uAcesa'), 1.05, 0.5, 0.085);
      attach(skin, 'aPos', buffers.pos, 3, g.UNSIGNED_SHORT, true);
      attach(skin, 'aNor', buffers.nor, 2, g.BYTE, true);
      attach(skin, 'aCor', buffers.cor, 3, g.UNSIGNED_BYTE, true);
      attach(skin, 'aLuz', buffers.luz, 3, g.UNSIGNED_BYTE, true);
      attach(skin, 'aAcesa', buffers.acesa, 1, g.UNSIGNED_BYTE, true);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, buffers.tri);
      g.drawElements(g.TRIANGLES, model.triangulos * 3, g.UNSIGNED_SHORT, 0);

      const eyes = programs.eye;
      g.useProgram(eyes.program);
      g.uniformMatrix4fv(eyes.uniforms('uTela'), false, screen);
      g.uniformMatrix4fv(eyes.uniforms('uLugar'), false, matrix);
      g.uniform3fv(eyes.uniforms('uOlhar'), eye);
      g.uniform3fv(eyes.uniforms('uDirLuz'), LIGHT);
      g.uniform3fv(eyes.uniforms('uIris'), rgb(model.iris[0]));
      g.uniform3fv(eyes.uniforms('uIris2'), rgb(model.iris[1]));
      g.uniform3f(eyes.uniforms('uEsticar'), 1, 1, 1);
      g.uniform1f(eyes.uniforms('uApaga'), part < 0 || part === 7 ? 1 : 1 - 0.5 * glow);
      attach(eyes, 'aPos', ballPoints, 3, g.FLOAT, false);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ballTriangles);
      for (const s of [1, -1]) {
        const { c: center, g: gaze, r: radius } = model.olho;
        g.uniform4f(eyes.uniforms('uBola'), s * center[0], center[1], center[2], radius);
        g.uniform3f(eyes.uniforms('uMira'), s * gaze[0], gaze[1], gaze[2]);
        g.drawElements(g.TRIANGLES, ball.t.length, g.UNSIGNED_SHORT, 0);
      }

      // The male's vocal sac swells and empties, as when he sings.
      if (actor.sings) {
        const seconds = (now - born) / 1000;
        const air =
          prefersReducedMotion() || tired
            ? 0.85
            : clamp(Math.sin(seconds * 2.1) * 1.5, 0, 1) ** 0.8;
        const q = model.papo;
        const radius = q[3] * (0.16 + 0.84 * air);
        const sac = programs.sac;
        g.useProgram(sac.program);
        g.uniformMatrix4fv(sac.uniforms('uTela'), false, screen);
        g.uniformMatrix4fv(sac.uniforms('uLugar'), false, matrix);
        g.uniform3fv(sac.uniforms('uOlhar'), eye);
        g.uniform3fv(sac.uniforms('uDirLuz'), LIGHT);
        g.uniform3fv(sac.uniforms('uCor'), rgb(model.cor_papo));
        g.uniform3f(sac.uniforms('uEsticar'), 1.05, 0.92, 1);
        g.uniform4f(sac.uniforms('uBola'), q[0], q[1] - 0.05 * air, q[2] + 0.06 * air, radius);
        attach(sac, 'aPos', ballPoints, 3, g.FLOAT, false);
        g.drawElements(g.TRIANGLES, ball.t.length, g.UNSIGNED_SHORT, 0);
      }
    }
  }

  // Battery is only spent when something moves: the finger, the camera going to another point or
  // the sac singing, and for a short while.
  function step(now: number): void {
    frame = 0;
    if (!alive || !onScreen) {
      return;
    }
    const elapsed = now - (previous || now);
    const dt = Math.min(50, elapsed);
    previous = now;
    let more = false;
    // On a weaker device, scrolling matters more: first the drawing loses sharpness, then the sac
    // stops moving.
    slow = elapsed > 45 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 8) {
      slow = 0;
      if (sharpness > 1) {
        sharpness = 1;
      } else {
        tired = true;
      }
    }
    if (!finger && Math.abs(speed) > 0.00002) {
      azimuth += speed * dt;
      speed *= Math.exp(-dt / 320);
      more = true;
    }
    if (target) {
      const goal = target;
      const k = clamp((now - startTime) / 720, 0, 1);
      const eased = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      const mix = (a: number, b: number) => a + (b - a) * eased;
      azimuth = mix(start.az, goal.az);
      elevation = mix(start.el, goal.el);
      view = {
        middle: start.middle.map((value, i) => mix(value, goal.middle[i] as number)) as Vec3,
        radius: mix(start.radius, goal.radius),
      };
      if (k >= 1) {
        target = null;
      }
      more = true;
    }
    if (Math.abs(glow - wantedGlow) > 0.01) {
      glow += (wantedGlow - glow) * (1 - Math.exp(-dt / 130));
      more = true;
    } else {
      glow = wantedGlow;
      if (!glow) {
        part = -1;
      }
    }
    if (cast.some((actor) => actor.sings) && !prefersReducedMotion() && !tired && now < until) {
      more = true;
    }
    if (!more || now - painted > 14) {
      painted = now;
      paint(now);
    }
    if (more) {
      request();
    }
  }
  function request(): void {
    if (!frame && alive && onScreen) {
      frame = requestAnimationFrame(step);
    }
  }
  function animate(): void {
    until = performance.now() + 9000;
    previous = 0;
    request();
  }

  canvas.style.touchAction = 'pan-y';
  canvas.style.cursor = 'grab';
  canvas.onpointerdown = (event) => {
    finger = { x: event.clientX, y: event.clientY, id: event.pointerId, t: performance.now() };
    speed = 0;
    target = null;
    if (event.pointerType !== 'touch') {
      canvas.setPointerCapture(event.pointerId);
    }
    canvas.style.cursor = 'grabbing';
    animate();
  };
  canvas.onpointermove = (event) => {
    if (finger?.id !== event.pointerId) {
      return;
    }
    const dx = event.clientX - finger.x;
    const dy = event.clientY - finger.y;
    const now = performance.now();
    const k = 2.9 / canvas.clientWidth;
    azimuth -= dx * k;
    if (event.pointerType !== 'touch') {
      elevation = clamp(elevation + dy * 0.006, 0.04, 1.25);
    }
    speed = ((-dx * k) / Math.max(8, now - finger.t)) * 0.8;
    finger = { ...finger, x: event.clientX, y: event.clientY, t: now };
    onTurn?.();
    animate();
  };
  canvas.onpointerup = canvas.onpointercancel = (event) => {
    if (finger?.id !== event.pointerId) {
      return;
    }
    if (performance.now() - finger.t > 60) {
      speed = 0;
    }
    finger = null;
    canvas.style.cursor = 'grab';
    request();
  };
  canvas.onkeydown = (event) => {
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-0.25, 0],
      ArrowRight: [0.25, 0],
      ArrowUp: [0, 0.12],
      ArrowDown: [0, -0.12],
    };
    const move = arrows[event.key];
    if (!move) {
      return;
    }
    event.preventDefault();
    azimuth += move[0];
    elevation = clamp(elevation + move[1], 0.04, 1.25);
    onTurn?.();
    animate();
  };
  const visibility = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1)?.isIntersecting ?? false;
    if (onScreen) {
      animate();
    }
  });
  const size = new ResizeObserver(() => request());
  visibility.observe(canvas);
  size.observe(canvas);
  const stop = () => {
    visibility.disconnect();
    size.disconnect();
    if (!alive) {
      return;
    }
    alive = false;
    cancelAnimationFrame(frame);
    g.getExtension('WEBGL_lose_context')?.loseContext();
  };
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    if (alive) {
      alive = false;
      onLost?.();
    }
  });
  onScreen = true;
  paint(performance.now());
  onScreen = false;

  return {
    stop,
    highlight(wanted, pose) {
      const mm = (cast[0] as (typeof cast)[number]).mm;
      if (wanted >= 0) {
        part = wanted;
        for (const [model, buffers] of uploaded) {
          g.bindBuffer(g.ARRAY_BUFFER, buffers.acesa);
          g.bufferData(g.ARRAY_BUFFER, partMask(model, wanted), g.STATIC_DRAW);
        }
      }
      wantedGlow = wanted >= 0 ? 1 : 0;
      speed = 0;
      let angle = pose ? pose.az : turn;
      // The shortest way around.
      angle += Math.round((azimuth - angle) / (2 * Math.PI)) * 2 * Math.PI;
      start = { az: azimuth, el: elevation, ...view };
      target = pose
        ? {
            az: angle,
            el: pose.el,
            middle: pose.middle.map((value) => value * mm) as Vec3,
            radius: pose.radius * mm,
          }
        : { az: angle, el: tilt, middle: firstMiddle, radius: firstRadius };
      startTime = performance.now();
      if (prefersReducedMotion()) {
        azimuth = target.az;
        elevation = target.el;
        view = { middle: target.middle, radius: target.radius };
        target = null;
        glow = wantedGlow;
      }
      animate();
    },
  };
}
