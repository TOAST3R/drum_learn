// Detecta golpes con el micrófono. Avisa con la hora del golpe (reloj del audio) y su fuerza (1 a 127).
const Mic = (() => {
  // Corre en el hilo de audio, así la hora es exacta aunque la página vaya cargada.
  // Se carga como data: porque Chrome no admite archivos ni blob: al abrir index.html directamente.
  const worklet = `registerProcessor('golpes', class extends AudioWorkletProcessor {
    constructor() { super(); this.thr = 0.03; this.env = 0; this.last = -1; this.hit = null; this.port.onmessage = e => { this.thr = e.data; }; }
    process(inputs) {
      const x = inputs[0][0];
      if (!x) return true;
      const N = 32, decay = Math.exp(-N / sampleRate / 0.04);
      for (let i = 0; i < x.length; i += N) {
        let p = 0;
        for (let j = i; j < i + N && j < x.length; j++) p = Math.max(p, Math.abs(x[j]));
        const t = currentTime + i / sampleRate;
        // Un golpe es un salto brusco sobre lo que ya sonaba, no la cola del anterior.
        if (!this.hit && p > this.thr && p > this.env * 1.8 && t - this.last > 0.05) { this.hit = { t, p }; this.last = t; }
        this.env = Math.max(p, this.env * decay);
        if (this.hit) {
          this.hit.p = Math.max(this.hit.p, p);
          if (t - this.hit.t > 0.006) { this.port.postMessage(this.hit); this.hit = null; }
        }
      }
      return true;
    }
  });`;
  let on = null, loaded = null, thr = 0.03;

  async function start(onHit, onEnd) {
    const ctx = Sound.init();
    // Los filtros para llamadas de voz se comen los golpes, así que se piden apagados.
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    try {
      loaded = loaded || ctx.audioWorklet.addModule('data:text/javascript,' + encodeURIComponent(worklet));
      await loaded;
    } catch (e) { loaded = null; stream.getTracks().forEach(t => t.stop()); throw e; }
    stop();
    const src = ctx.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(ctx, 'golpes', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    node.port.postMessage(thr);
    node.port.onmessage = e => onHit(e.data.t, clamp(Math.round(127 + 40 * Math.log10(e.data.p)), 1, 127));
    src.connect(node);
    stream.getTracks()[0].onended = () => { stop(); onEnd(); };
    on = { stream, src, node };
  }
  function stop() {
    if (!on) return;
    on.node.port.onmessage = null; on.src.disconnect(); on.stream.getTracks().forEach(t => t.stop()); on = null;
  }
  // De 0 (solo golpes fuertes) a 100 (muy sensible).
  function sensitivity(v) { thr = 10 ** (-(10 + v * 0.4) / 20); if (on) on.node.port.postMessage(thr); }
  return { start, stop, sensitivity, active: () => !!on };
})();
