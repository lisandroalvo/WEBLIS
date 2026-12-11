/* Lunar scene renderer.
   A single full-screen raymarch. It is expensive, so it renders only when
   something changes: low resolution while the camera moves, then one
   full-quality frame once everything has settled. */
const VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}';

export function glOK() {
  if (/[?&]nogl\b/.test(location.search)) return false;
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

export class Scene {
  constructor(canvas, src) {
    this.cv = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = this.pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, src));
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.u = {}; ['uR', 'uCam', 'uYaw', 'uPush', 'uImgOn', 'uImgAsp', 'uImg', 'uQ'].forEach((n) => { this.u[n] = gl.getUniformLocation(pr, n); });
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(this.u.uImg, 0);
    this.imgAsp = 1;
    this.narrow = matchMedia('(max-width: 760px)').matches;
  }

  setImage(img) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.imgAsp = img.naturalWidth / img.naturalHeight;
  }

  /* q: 0 = moving (cheap), 1 = still (full quality) */
  draw(s, q) {
    const gl = this.gl, cv = this.cv;
    const css = [cv.clientWidth || innerWidth, cv.clientHeight || innerHeight];
    const dpr = Math.min(devicePixelRatio || 1, this.narrow ? 2 : 1.5);
    const k = q ? dpr : (this.narrow ? .5 : .42);
    const w = Math.max(2, Math.round(css[0] * k)), h = Math.max(2, Math.round(css[1] * k));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(this.u.uR, w, h);
    gl.uniform3f(this.u.uCam, s.cx, s.cy, 0);
    gl.uniform1f(this.u.uYaw, s.yaw);
    gl.uniform1f(this.u.uPush, s.push);
    gl.uniform1f(this.u.uImgOn, s.img);
    gl.uniform1f(this.u.uImgAsp, this.imgAsp);
    gl.uniform1f(this.u.uQ, q ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy() {
    const gl = this.gl;
    gl.deleteTexture(this.tex); gl.deleteBuffer(this.buf); gl.deleteProgram(this.pr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
