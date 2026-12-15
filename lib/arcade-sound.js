let audio;
let muted = false;

export function isMuted() {
  try { muted = localStorage.getItem('arcade:mute') === 'yes'; } catch {}
  return muted;
}
export function setMuted(value) {
  muted = value;
  try { localStorage.setItem('arcade:mute', value ? 'yes' : 'no'); } catch {}
}

export function cardSound(kind) {
  if (isMuted() || !audio || audio.state !== 'running') return;
  const riffle = kind === 'shuffle', count = riffle ? 11 : 1;
  for (let index = 0; index < count; ++index) {
    const duration = riffle ? .038 : .065, length = Math.ceil(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1,length,audio.sampleRate), samples = buffer.getChannelData(0);
    let seed = 3251 + index;
    for (let sample = 0; sample < length; ++sample) { seed = (seed * 16807) % 2147483647; samples[sample] = seed / 1073741824 - 1; }
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    const start = audio.currentTime + index * .031;
    source.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = kind === 'place' ? 900 : 2400 + index * 80;
    gain.gain.setValueAtTime(.0001,start); gain.gain.exponentialRampToValueAtTime(riffle ? .08 : .13,start+.004); gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(filter).connect(gain).connect(audio.destination); source.start(start); source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }
}

export function wakeAudio() {
  if (isMuted() || !window.AudioContext) return;
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume().catch(() => {}); } catch {}
}

export async function chime(kind) {
  if (isMuted() || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') await audio.resume();
    if (isMuted()) return;
    const notes = kind === 'portal' ? [220,329.63,440,659.25] : kind === 'stamp' ? [880,1174.66] : kind === 'desk' ? [392,493.88] : kind === 'win' ? [523.25,659.25,783.99,1046.5] : kind === 'lose' ? [392,329.63,261.63] : [523.25,783.99];
    const now=audio.currentTime;
    for (const [index, frequency] of notes.entries()) {
      const voice=audio.createOscillator(), envelope=audio.createGain();
      const start=now+.066*index, release=kind==='portal' ? .36 : .19;
      voice.type=index%2?'sine':'triangle'; voice.frequency.setValueAtTime(frequency,start);
      envelope.gain.setValueAtTime(.0001,start); envelope.gain.exponentialRampToValueAtTime(.047,start+.018); envelope.gain.exponentialRampToValueAtTime(.0001,start+release);
      voice.connect(envelope).connect(audio.destination); voice.start(start); voice.stop(start+release+.02);
      voice.onended=()=>{voice.disconnect();envelope.disconnect();};
    }
  } catch {}
}
