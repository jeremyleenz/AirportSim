"use strict";

const world = (() => {
  const unit = vector => {
    const length = Math.hypot(...vector) || 1;
    return vector.map(value => value / length);
  };
  const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  const subtract = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  const colorCache = new Map();

  function rgb(hex) {
    if (!colorCache.has(hex)) {
      const value = parseInt(hex.replace("#", ""), 16);
      colorCache.set(hex, [value >> 16, (value >> 8) & 255, value & 255].map(n => n / 255));
    }
    return colorCache.get(hex);
  }

  class Mesh {
    constructor() {
      this.data = [];
    }

    face(points, color, normal = unit(cross(subtract(points[1], points[0]), subtract(points[2], points[0])))) {
      const channels = rgb(color);
      for (let i = 1; i < points.length - 1; i++) {
        for (const vertex of [points[0], points[i], points[i + 1]]) {
          this.data.push(...vertex, ...normal, ...channels);
        }
      }
      return this;
    }

    flat(points, y, color) {
      return this.face(points.map(([x, z]) => [x, y, z]), color, [0, 1, 0]);
    }

    rect(x, y, z, w, d, color) {
      return this.flat([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2],
        [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], y, color);
    }

    box(x, y, z, w, h, d, color, angle = 0) {
      const c = Math.cos(angle), s = Math.sin(angle);
      const corner = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c];
      const a = corner(-w / 2, 0, -d / 2), b = corner(w / 2, 0, -d / 2);
      const f = corner(-w / 2, 0, d / 2), g = corner(w / 2, 0, d / 2);
      const A = corner(-w / 2, h, -d / 2), B = corner(w / 2, h, -d / 2);
      const F = corner(-w / 2, h, d / 2), G = corner(w / 2, h, d / 2);
      return this.face([A, F, G, B], color).face([a, A, B, b], color)
        .face([f, g, G, F], color).face([a, f, F, A], color).face([b, B, G, g], color);
    }

    // Horizontal path markings are built from shared-width segments.
    line(a, b, width, y, color) {
      const [dx, dz] = subtract(b, a);
      const k = width / (2 * (Math.hypot(dx, dz) || 1));
      const x = dz * k, z = -dx * k;
      return this.flat([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z],
        [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], y, color);
    }

    path(points, width, y, color) {
      for (let i = 1; i < points.length; i++) this.line(points[i - 1], points[i], width, y, color);
      return this;
    }

    ring(x, y, z, lower, upper, height, color, segments = 12) {
      const top = [];
      for (let i = 0; i < segments; i++) {
        const a = 2 * Math.PI * i / segments, b = 2 * Math.PI * (i + 1) / segments;
        const p = [x + upper * Math.cos(a), y + height, z + upper * Math.sin(a)];
        const q = [x + upper * Math.cos(b), y + height, z + upper * Math.sin(b)];
        top.push(p);
        this.face([[x + lower * Math.cos(a), y, z + lower * Math.sin(a)], p, q,
          [x + lower * Math.cos(b), y, z + lower * Math.sin(b)]], color);
      }
      if (upper) this.face(top, color, [0, 1, 0]);
      return this;
    }
  }

  const cameraX = unit([1, 0, 1]);
  const cameraZ = unit([-1, 1, 1]);
  const cameraY = cross(cameraZ, cameraX);
  const cameraAxes = [[cameraX, cameraY, cameraZ]];
  for (let turn = 1; turn < 4; turn++) {
    cameraAxes.push(cameraAxes[turn - 1].map(([x, y, z]) => [z, y, -x]));
  }
  const lightZ = unit([-0.48, 1, -0.69]);
  const lightX = unit(cross([0, 1, 0], lightZ));
  const lightY = cross(lightZ, lightX);
  const pickBounds = new WeakMap();
  const clipDepth = 160;

  function inverseModelRotation({angle = 0, pitch = 0}) {
    const c = Math.cos(angle), s = Math.sin(angle), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // Undo the same yaw and pitch that the vertex shader applies to the mesh.
    return ([vx, vy, vz]) => {
      const rotatedZ = s * vx + c * vz;
      return [c * vx - s * vz, cp * vy - sp * rotatedZ, sp * vy + cp * rotatedZ];
    };
  }

  function rayDepth(object, origin, forward, minimumDepth) {
    const {mesh, x = 0, y = 0, z = 0} = object;
    const inverseRotation = inverseModelRotation(object);
    const start = inverseRotation(subtract(origin, [x, y, z]));
    const direction = inverseRotation(forward);
    const {data} = mesh;
    let bounds = pickBounds.get(mesh);
    if (!bounds) {
      bounds = Array.from({length: 3}, (_, axis) => {
        let low = Infinity, high = -Infinity;
        for (let i = axis; i < data.length; i += 9) {
          low = Math.min(low, data[i]);
          high = Math.max(high, data[i]);
        }
        return [low, high];
      });
      pickBounds.set(mesh, bounds);
    }
    let near = Math.max(-clipDepth, minimumDepth), far = clipDepth;
    for (const [axis, [low, high]] of bounds.entries()) {
      if (Math.abs(direction[axis]) < 1e-8) {
        if (start[axis] < low || start[axis] > high) return -Infinity;
      } else {
        const a = (low - start[axis]) / direction[axis];
        const b = (high - start[axis]) / direction[axis];
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
        if (near > far) return -Infinity;
      }
    }

    let closest = -Infinity;
    for (let i = 0; i < data.length; i += 27) {
      const a = data.slice(i, i + 3);
      const edgeAB = subtract(data.slice(i + 9, i + 12), a);
      const edgeAC = subtract(data.slice(i + 18, i + 21), a);
      const perpendicular = cross(direction, edgeAC);
      const determinant = dot(edgeAB, perpendicular);
      if (Math.abs(determinant) < 1e-8) continue;
      const relative = subtract(start, a);
      const u = dot(relative, perpendicular) / determinant;
      if (u < -1e-8 || u > 1 + 1e-8) continue;
      const normal = cross(relative, edgeAB);
      const v = dot(direction, normal) / determinant;
      if (v < -1e-8 || u + v > 1 + 1e-8) continue;
      const depth = dot(edgeAC, normal) / determinant;
      if (depth >= near - 1e-8 && depth <= far + 1e-8) closest = Math.max(closest, depth);
    }
    return closest;
  }

  function matrix(x, y, z, sizeX, sizeY, offsetX = 0, offsetY = 0) {
    return [x[0] / sizeX, y[0] / sizeY, -z[0] / clipDepth, 0,
      x[1] / sizeX, y[1] / sizeY, -z[1] / clipDepth, 0,
      x[2] / sizeX, y[2] / sizeY, -z[2] / clipDepth, 0,
      offsetX, offsetY, 0, 1];
  }

  const modelSource = `
    uniform vec4 model;
    uniform float pitch;
    vec3 tilt(vec3 p) {
      float c = cos(pitch), s = sin(pitch);
      return vec3(p.x, c*p.y+s*p.z, -s*p.y+c*p.z);
    }
    vec3 turn(vec3 p) {
      float c = cos(model.w), s = sin(model.w);
      return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z);
    }
  `;

  function program(gl, vertex, fragment) {
    const result = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, "#version 300 es\n" + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(result, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
    return result;
  }

  function createWebGLRenderer(canvas, gl) {
    const scene = program(gl, `
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 normal;
      layout(location=2) in vec3 color;
      uniform mat4 camera, sun;
      out vec3 vColor, vPosition, vNormal;
      out vec4 vShadow;
      ${modelSource}
      void main() {
        vec4 point = vec4(turn(tilt(position)) + model.xyz, 1.);
        vColor = color; vPosition = point.xyz; vNormal = turn(tilt(normal));
        vShadow = sun * point;
        gl_Position = camera * point;
      }
    `, `
      precision highp float;
      in vec3 vColor, vPosition, vNormal;
      in vec4 vShadow;
      uniform sampler2D depthMap;
      uniform vec3 light;
      out vec4 outputColor;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec3 n = normalize(vNormal);
        float incidence = max(0., dot(n, light));
        vec3 p = vShadow.xyz * .5 + .5;
        float obscured = 0.;
        if (all(greaterThan(p.xy, vec2(.002))) && all(lessThan(p.xy, vec2(.998)))) {
          float bias = .00039 + (1. - incidence) * .00055;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            obscured += step(texture(depthMap, p.xy + vec2(float(x), float(y)) / 2048.).r + bias, p.z);
          }
        }
        float grain = (hash(floor(vPosition.xz * 12.)) - .5) * .040;
        float textureAmount = smoothstep(.96, 1., n.y) * (1. - smoothstep(.15, .7, vPosition.y));
        vec3 ambient = vec3(.745, .79, .815) + max(n.y, 0.) * .055;
        vec3 sunlight = vec3(.224, .205, .175) * incidence * (1. - .94 * obscured / 9.);
        outputColor = vec4((vColor + grain * textureAmount) * (ambient + sunlight), 1.);
      }
    `);
    const shadow = program(gl, `
      layout(location=0) in vec3 position;
      uniform mat4 sun;
      ${modelSource}
      void main() { gl_Position = sun * vec4(turn(tilt(position)) + model.xyz, 1.); }
    `, `precision highp float; void main() {}`);

    const locations = (p, names) => Object.fromEntries(names.map(name => [name, gl.getUniformLocation(p, name)]));
    const sceneLoc = locations(scene, ["camera", "sun", "light", "depthMap", "model", "pitch"]);
    const shadowLoc = locations(shadow, ["sun", "model", "pitch"]);
    const lightMatrix = matrix(lightX, lightY, lightZ, 90, 72);
    const depthMap = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depthMap);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthMap, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Shadow framebuffer is unavailable");
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const meshes = new WeakMap();
    function upload(mesh) {
      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.STATIC_DRAW);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
      }
      const drawable = {vao, count: mesh.data.length / 9};
      meshes.set(mesh, drawable);
      return drawable;
    }

    function draw(objects, uniform, shadows) {
      let bound = null;
      for (const object of objects) {
        if (object.pickOnly || (shadows && object.castShadow === false)) continue;
        const drawable = meshes.get(object.mesh) || upload(object.mesh);
        if (drawable !== bound) gl.bindVertexArray(drawable.vao);
        bound = drawable;
        gl.uniform4f(uniform.model, object.x || 0, object.y || 0, object.z || 0, object.angle || 0);
        gl.uniform1f(uniform.pitch, object.pitch || 0);
        gl.drawArrays(gl.TRIANGLES, 0, drawable.count);
      }
    }

    return (objects, view) => {
      const halfW = view.width / (2 * view.scale), halfH = view.height / (2 * view.scale);
      const viewMatrix = matrix(...cameraAxes[view.turn], halfW, halfH,
        -.01 + 2 * view.x / view.width, -.02 - 2 * view.y / view.height);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.viewport(0, 0, 2048, 2048);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadow);
      gl.uniformMatrix4fv(shadowLoc.sun, false, lightMatrix);
      draw(objects, shadowLoc, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(.47, .55, .48, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(scene);
      gl.bindTexture(gl.TEXTURE_2D, depthMap);
      gl.uniform1i(sceneLoc.depthMap, 0);
      gl.uniformMatrix4fv(sceneLoc.camera, false, viewMatrix);
      gl.uniformMatrix4fv(sceneLoc.sun, false, lightMatrix);
      gl.uniform3fv(sceneLoc.light, lightZ);
      draw(objects, sceneLoc, false);
    };
  }

  // Draw to the same canvas and use the same projection and picking when
  // the browser can't create a WebGL context. Cap the pixel count for CPUs.
  function createSoftwareRenderer(canvas) {
    const context = canvas.getContext("2d", {alpha: false});
    if (!context) throw new Error("No canvas renderer is available");
    let frame, pixels, depth, background, backgroundDepth, lastView, lastObjects;
    const pack = (r, g, b) => 0xff000000 | (b << 16) | (g << 8) | r;
    const scaleChannel = (color, ambient, sunlight) => Math.min(255, Math.round(255 * color * (ambient + sunlight)));
    const screen = new Float64Array(9);

    function drawObject(object, view, width, height, density) {
      if (object.pickOnly) return;
      const unrotate = inverseModelRotation(object);
      const [rightAxis, upAxis, forwardAxis] = cameraAxes[view.turn];
      const right = unrotate(rightAxis), down = unrotate(upAxis).map(value => -value);
      const forward = unrotate(forwardAxis), sunlight = unrotate(lightZ), up = unrotate([0, 1, 0]);
      const position = [object.x || 0, object.y || 0, object.z || 0];
      const left = (view.width * .495 + view.x + dot(rightAxis, position) * view.scale) * density;
      const top = (view.height * .51 + view.y - dot(upAxis, position) * view.scale) * density;
      const originDepth = dot(forwardAxis, position);
      const scale = view.scale * density;
      const {data} = object.mesh;
      for (let i = 0; i < data.length; i += 27) {
        for (let vertex = 0; vertex < 3; vertex++) {
          const index = i + vertex * 9, target = vertex * 3;
          const x = data[index], y = data[index + 1], z = data[index + 2];
          screen[target] = left + (right[0] * x + right[1] * y + right[2] * z) * scale;
          screen[target + 1] = top + (down[0] * x + down[1] * y + down[2] * z) * scale;
          screen[target + 2] = originDepth + forward[0] * x + forward[1] * y + forward[2] * z;
        }
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = screen;
        const leftPixel = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5));
        const rightPixel = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx) - .5));
        const topPixel = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5));
        const bottomPixel = Math.min(height - 1, Math.floor(Math.max(ay, by, cy) - .5));
        if (leftPixel > rightPixel || topPixel > bottomPixel) continue;

        const abX = bx - ax, abY = by - ay, acX = cx - ax, acY = cy - ay;
        const area = abX * acY - abY * acX;
        if (Math.abs(area) < 1e-8) continue;
        const normalX = data[i + 3], normalY = data[i + 4], normalZ = data[i + 5];
        const diffuse = Math.max(0, normalX * sunlight[0] + normalY * sunlight[1] + normalZ * sunlight[2]);
        const sky = Math.max(0, normalX * up[0] + normalY * up[1] + normalZ * up[2]) * .055;
        const color = pack(scaleChannel(data[i + 6], .745 + sky, diffuse * .224),
          scaleChannel(data[i + 7], .79 + sky, diffuse * .205),
          scaleChannel(data[i + 8], .815 + sky, diffuse * .175));
        const stepU = acY / area, stepV = -abY / area;
        for (let y = topPixel; y <= bottomPixel; y++) {
          const dx = leftPixel + .5 - ax, dy = y + .5 - ay;
          let u = (dx * acY - dy * acX) / area, v = (abX * dy - abY * dx) / area;
          let pixel = y * width + leftPixel;
          for (let x = leftPixel; x <= rightPixel; x++, pixel++, u += stepU, v += stepV) {
            if (u < -1e-8 || v < -1e-8 || u + v > 1 + 1e-8) continue;
            const distance = az + u * (bz - az) + v * (cz - az);
            if (distance < depth[pixel] || Math.abs(distance) > clipDepth) continue;
            depth[pixel] = distance;
            pixels[pixel] = color;
          }
        }
      }
    }

    return (objects, view, staticCount) => {
      const {width, height} = canvas;
      const density = width / Math.max(1, view.width);
      if (!frame || frame.width !== width || frame.height !== height) {
        frame = context.createImageData(width, height);
        pixels = new Uint32Array(frame.data.buffer);
        depth = new Float32Array(pixels.length);
        lastView = null;
      }
      const cached = staticCount > 0 && lastView && Object.keys(view).every(key => view[key] === lastView[key]) &&
        lastObjects.length === staticCount && lastObjects.every((object, i) => object === objects[i]);
      if (cached) {
        pixels.set(background);
        depth.set(backgroundDepth);
      } else {
        pixels.fill(pack(120, 140, 122));
        depth.fill(-Infinity);
        for (let i = 0; i < staticCount; i++) drawObject(objects[i], view, width, height, density);
        if (staticCount) {
          background ??= new Uint32Array(pixels.length);
          backgroundDepth ??= new Float32Array(depth.length);
          if (background.length !== pixels.length) background = new Uint32Array(pixels.length);
          if (backgroundDepth.length !== depth.length) backgroundDepth = new Float32Array(depth.length);
          background.set(pixels);
          backgroundDepth.set(depth);
          lastView = {...view};
          lastObjects = objects.slice(0, staticCount);
        } else lastView = null;
      }
      for (let i = staticCount; i < objects.length; i++) drawObject(objects[i], view, width, height, density);
      context.putImageData(frame, 0, 0);
    };
  }

  function createRenderer(canvas) {
    const gl = canvas.getContext("webgl2", {antialias: true, alpha: false});
    const drawScene = gl ? createWebGLRenderer(canvas, gl) : createSoftwareRenderer(canvas);
    const view = {zoom: 1, x: 0, y: 0, turn: 0, scale: 1, width: 1, height: 1};
    let renderedObjects = [];
    let renderedView = {...view};
    function resize() {
      const width = canvas.clientWidth, height = canvas.clientHeight;
      // Keep the ground under the centre of the map fixed through orientation changes.
      const changed = width !== view.width || height !== view.height;
      const anchor = changed && view.scale && view.width > 1 && pointOnPlane(view.width / 2, view.height / 2, 0);
      const density = gl ? Math.min(window.devicePixelRatio || 1, 1.65)
        : Math.min(1, 880 / Math.max(1, width), 680 / Math.max(1, height));
      const pixelWidth = Math.max(1, Math.round(width * density));
      const pixelHeight = Math.max(1, Math.round(height * density));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      Object.assign(view, {width, height, scale: Math.min(width / 151, height / 89) * view.zoom});
      if (anchor) {
        const [x, y] = project(...anchor);
        view.x += width / 2 - x;
        view.y += height / 2 - y;
      }
    }

    function project(x, y, z, camera = view) {
      const point = [x, y, z];
      const [right, up] = cameraAxes[camera.turn];
      return [camera.width * .495 + camera.x + dot(right, point) * camera.scale,
        camera.height * .51 + camera.y - dot(up, point) * camera.scale];
    }

    function projectBounds(object) {
      const {mesh, x = 0, y = 0, z = 0} = object;
      const [screenX, screenY] = project(x, y, z);
      const inverseRotation = inverseModelRotation(object);
      const [rightAxis, upAxis] = cameraAxes[view.turn].map(inverseRotation);
      const {data} = mesh;
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (let i = 0; i < data.length; i += 9) {
        const px = data[i], py = data[i + 1], pz = data[i + 2];
        const horizontal = screenX + (px * rightAxis[0] + py * rightAxis[1] + pz * rightAxis[2]) * view.scale;
        const vertical = screenY - (px * upAxis[0] + py * upAxis[1] + pz * upAxis[2]) * view.scale;
        left = Math.min(left, horizontal);
        top = Math.min(top, vertical);
        right = Math.max(right, horizontal);
        bottom = Math.max(bottom, vertical);
      }
      return {left, top, right, bottom};
    }

    function rayOrigin(x, y, view) {
      const horizontal = (x - view.width * .495 - view.x) / view.scale;
      const vertical = (view.height * .51 + view.y - y) / view.scale;
      const [right, up] = cameraAxes[view.turn];
      return right.map((value, i) => horizontal * value + vertical * up[i]);
    }

    function pointOnPlane(x, y, height, camera = view) {
      // Placement follows the camera even between a pan event and the next frame.
      const origin = rayOrigin(x, y, camera);
      const forward = cameraAxes[camera.turn][2];
      const depth = (height - origin[1]) / forward[1];
      return origin.map((value, i) => value + depth * forward[i]);
    }

    function turnCamera(step, camera = view) {
      if (camera === view) resize();
      const x = camera.width / 2, y = camera.height / 2;
      const anchor = camera.scale && pointOnPlane(x, y, 0, camera);
      camera.turn = (camera.turn + step + 4) % 4;
      if (anchor) {
        const [nextX, nextY] = project(...anchor, camera);
        camera.x += x - nextX;
        camera.y += y - nextY;
      }
    }

    function pickObject(x, y, key) {
      const origin = rayOrigin(x, y, renderedView);
      const forward = cameraAxes[renderedView.turn][2];
      let hit, depth = -Infinity;
      for (const object of renderedObjects) {
        if (!object[key]) continue;
        const candidate = rayDepth(object, origin, forward, depth);
        if (candidate > depth) {
          hit = object[key];
          depth = candidate;
        }
      }
      if (!hit) return null;
      if (renderedObjects.some(object => !object[key] && !object.guide && !object.pickOnly &&
        rayDepth(object, origin, forward, depth) > depth)) return null;
      return hit;
    }

    function render(objects, focus, staticCount = 0) {
      resize();
      if (focus) {
        const [right, up] = cameraAxes[view.turn];
        view.x = -dot(right, focus) * view.scale;
        view.y = dot(up, focus) * view.scale;
      }
      renderedObjects = view.turn ? objects.map(object => object.cameraVariants?.[view.turn] ?? object) : objects;
      drawScene(renderedObjects, view, staticCount);
      renderedView = {...view};
    }

    function fit(bounds, defaultZoom = 1) {
      resize();
      if (!bounds) {
        Object.assign(view, {zoom: defaultZoom, x: 0, y: 0});
        return;
      }
      const {left, right, back, front} = bounds;
      const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
      const span = right - left + front - back;
      const scale = Math.min(width * .88 / (span * cameraX[0]), height * .84 / (span * cameraY[0] + 12));
      view.zoom = scale / Math.min(width / 151, height / 89);
      const centre = [(left + right) / 2, 1, (back + front) / 2];
      const [horizontal, vertical] = cameraAxes[view.turn];
      view.x = -dot(horizontal, centre) * scale;
      view.y = dot(vertical, centre) * scale;
    }

    return {view, render, project, projectBounds, pointOnPlane, fit, turnCamera,
      pickAircraft: (x, y) => pickObject(x, y, "flightId"), pickStation: (x, y) => pickObject(x, y, "stationId")};
  }

  return {Mesh, createRenderer};
})();
