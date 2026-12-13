// Dev check: transcribe a WAV (16 kHz mono PCM16) with the same model the app uses.
const fs = require('fs'), path = require('path');
(async () => {
  const buf = fs.readFileSync(process.argv[2]);
  const at = buf.indexOf(Buffer.from('data'));
  const pcm = new Int16Array(buf.buffer, buf.byteOffset + at + 8, Math.floor((buf.length - at - 8) / 2));
  const audio = Float32Array.from(pcm, v => v / 32768);
  const t = await import('@huggingface/transformers');
  t.env.cacheDir = path.resolve(process.argv[3]);
  const t0 = Date.now();
  const asr = await t.pipeline('automatic-speech-recognition', 'Xenova/whisper-base.en', { dtype: 'q8' });
  const t1 = Date.now();
  const out = await asr(audio, { chunk_length_s: 30, stride_length_s: 5 });
  console.log(JSON.stringify({ loadMs: t1 - t0, runMs: Date.now() - t1, seconds: audio.length / 16000, text: out.text }));
})().catch(e => { console.error('ASR TEST FAILED', e); process.exit(1); });
