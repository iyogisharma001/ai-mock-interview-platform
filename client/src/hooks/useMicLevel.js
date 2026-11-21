// Microphone check for the lobby: asks for permission and reports a live input level (0..1).
// Granting access here also means speech recognition will not need to ask again mid-interview.
import { useCallback, useEffect, useRef, useState } from 'react';

export function useMicLevel() {
  const [state, setState] = useState('idle'); // idle | asking | live | denied | unsupported
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState(false); // the level went clearly above silence at least once
  const stream = useRef(null);
  const context = useRef(null);
  const frame = useRef(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    context.current?.close().catch(() => {});
    stream.current = null;
    context.current = null;
    setLevel(0);
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('unsupported');
      return;
    }
    stop();
    setState('asking');
    setHeard(false);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      setState('denied');
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    context.current = new Ctx();
    const analyser = context.current.createAnalyser();
    analyser.fftSize = 1024;
    context.current.createMediaStreamSource(stream.current).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const tick = () => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const s of samples) sum += s * s;
      const value = Math.min(1, Math.sqrt(sum / samples.length) * 6); // RMS, scaled so speech fills the bar
      setLevel((prev) => prev * 0.6 + value * 0.4); // smooth the flicker
      if (value > 0.18) setHeard(true);
      frame.current = requestAnimationFrame(tick);
    };
    tick();
    setState('live');
  }, [stop]);

  useEffect(() => stop, [stop]);

  return { state, level, heard, start, stop };
}
