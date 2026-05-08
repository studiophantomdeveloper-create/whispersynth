export type SynthType = 'AM' | 'RM' | 'FM';
export type Waveform = 'sine' | 'square' | 'sawtooth' | 'triangle';
export type FilterMode = 'highpass' | 'notch' | 'bandpass';
export type NoiseType = 'pink' | 'white';

export interface SynthParams {
  master: number;
  
  carrierWave: Waveform;
  carrierAmp: number;
  carrierPitch: number; // Semitones relative to root
  
  modWave: Waveform;
  modAmp: number;
  modPitch: number; // Semitones relative to root
  
  synthType: SynthType;
  
  noiseType: NoiseType;
  noiseAmp: number;
  
  lfoDepth: number;
  lfoRate: number;
  
  envA: number;
  envD: number;
  envS: number;
  envR: number;
  
  filterType: FilterMode;
  filterFc: number;
  filterQ: number;

  reverbMix: number; // 0 to 1
}

export class WebSynth {
  ctx: AudioContext;
  masterGain: GainNode;
  
  activeVoices: Map<number, Voice> = new Map();
  params: SynthParams;
  analyser: AnalyserNode;
  
  reverbNode: ConvolverNode;
  reverbWet: GainNode;
  reverbDry: GainNode;

  // Global noise buffers
  whiteNoiseBuffer: AudioBuffer;
  pinkNoiseBuffer: AudioBuffer;

  constructor(params: SynthParams) {
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    
    // Reverb Setup
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this.createImpulseResponse(2.5, 2.0); // 2.5s duration, 2s decay
    
    this.reverbWet = this.ctx.createGain();
    this.reverbDry = this.ctx.createGain();
    
    // Routing
    this.masterGain.connect(this.analyser);
    
    this.analyser.connect(this.reverbDry);
    this.reverbDry.connect(this.ctx.destination);
    
    this.analyser.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbWet);
    this.reverbWet.connect(this.ctx.destination);
    
    this.params = params;
    this.updateReverb();
    this.updateMasterVolume();

    // Generate noise buffers
    const bufferSize = this.ctx.sampleRate * 2; 
    this.whiteNoiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const whiteData = this.whiteNoiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      whiteData[i] = Math.random() * 2 - 1;
    }

    this.pinkNoiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const pinkData = this.pinkNoiseBuffer.getChannelData(0);
    let b0=0, b1=0, b2=0, b3=0, b4=0, b5=0, b6=0;
    for (let i = 0; i < bufferSize; i++) {
      let white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pinkData[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      pinkData[i] *= 0.11; 
      b6 = white * 0.115926;
    }
  }

  updateMasterVolume() {
    this.masterGain.gain.setTargetAtTime(this.params.master, this.ctx.currentTime, 0.05);
  }

  updateReverb() {
    const now = this.ctx.currentTime;
    const mix = this.params.reverbMix;
    this.reverbWet.gain.setTargetAtTime(mix, now, 0.05);
    this.reverbDry.gain.setTargetAtTime(1 - mix, now, 0.05);
  }

  createImpulseResponse(duration: number, decay: number) {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * duration;
    const impulse = this.ctx.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    for (let i = 0; i < length; i++) {
      const n = length - i;
      const envelope = Math.pow(n / length, decay);
      left[i] = (Math.random() * 2 - 1) * envelope;
      right[i] = (Math.random() * 2 - 1) * envelope;
    }
    return impulse;
  }

  updateParams(newParams: Partial<SynthParams>) {
    this.params = { ...this.params, ...newParams };
    this.updateMasterVolume();
    this.updateReverb();
    this.activeVoices.forEach(voice => voice.updateParams(this.params));
  }

  noteOn(midiNote: number) {
    // Monophonic behavior: kill previous voice
    this.noteOffAll();

    const voice = new Voice(this.ctx, this.masterGain, midiNote, this.params, this.whiteNoiseBuffer, this.pinkNoiseBuffer);
    this.activeVoices.set(midiNote, voice);
    voice.start();
  }

  noteOff(midiNote: number) {
    const voice = this.activeVoices.get(midiNote);
    if (voice) {
      voice.stop();
      this.activeVoices.delete(midiNote);
    }
  }

  noteOffAll() {
    this.activeVoices.forEach((voice, note) => {
      voice.stop();
      this.activeVoices.delete(note);
    });
  }
}

class Voice {
  ctx: AudioContext;
  carrierOsc: OscillatorNode;
  modOsc: OscillatorNode;
  lfoOsc: OscillatorNode;
  
  carrierGain: GainNode;
  modGain: GainNode;
  private lfoGain: GainNode;
  
  noiseSource: AudioBufferSourceNode;
  noiseGain: GainNode;

  filter: BiquadFilterNode;
  envGain: GainNode;

  midiNote: number;
  params: SynthParams;
  
  carrierBaseFreq: number;
  modBaseFreq: number;

  constructor(ctx: AudioContext, destination: AudioNode, midiNote: number, params: SynthParams, whiteNoise: AudioBuffer, pinkNoise: AudioBuffer) {
    this.ctx = ctx;
    this.midiNote = midiNote;
    this.params = params;

    this.carrierBaseFreq = this.midiToFreq(midiNote + params.carrierPitch);
    this.modBaseFreq = this.midiToFreq(midiNote + params.modPitch);

    // Filter
    this.filter = ctx.createBiquadFilter();
    this.filter.type = params.filterType;
    this.filter.frequency.value = params.filterFc;
    this.filter.Q.value = params.filterQ;

    // ADSR Envelope
    this.envGain = ctx.createGain();
    this.envGain.gain.value = 0;
    
    // Connect chain
    this.filter.connect(this.envGain);
    this.envGain.connect(destination);

    // Carrier
    this.carrierOsc = ctx.createOscillator();
    this.carrierOsc.type = params.carrierWave;
    this.carrierOsc.frequency.value = this.carrierBaseFreq;
    
    this.carrierGain = ctx.createGain();
    this.carrierGain.gain.value = params.carrierAmp;
    
    // Modulator
    this.modOsc = ctx.createOscillator();
    this.modOsc.type = params.modWave;
    this.modOsc.frequency.value = this.modBaseFreq;
    
    this.modGain = ctx.createGain();

    // Noise
    this.noiseSource = ctx.createBufferSource();
    this.noiseSource.buffer = params.noiseType === 'pink' ? pinkNoise : whiteNoise;
    this.noiseSource.loop = true;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = params.noiseAmp;
    this.noiseSource.connect(this.noiseGain);
    this.noiseGain.connect(this.filter);

    // LFO
    this.lfoOsc = ctx.createOscillator();
    this.lfoOsc.type = 'sine';
    this.lfoOsc.frequency.value = params.lfoRate;
    this.lfoGain = ctx.createGain();
    this.lfoGain.gain.value = params.lfoDepth; // Modulates frequency directly

    this.lfoOsc.connect(this.lfoGain);
    this.lfoGain.connect(this.carrierOsc.frequency);
    this.lfoGain.connect(this.modOsc.frequency);

    // Setup Synthesis Routing
    this.setupSynthesisRouting();
  }

  setupSynthesisRouting() {
    if (this.params.synthType === 'AM') {
      // AM: Modulator changes amplitude of Carrier
      // Output = Carrier * (1 + Modulator * modAmp)
      this.modGain.gain.value = this.params.modAmp;
      
      const amNode = this.ctx.createGain();
      amNode.gain.value = 1; // Base gain
      
      this.modOsc.connect(this.modGain);
      this.modGain.connect(amNode.gain); // Modulate gain
      
      this.carrierOsc.connect(amNode);
      amNode.connect(this.carrierGain);
      this.carrierGain.connect(this.filter);
      
    } else if (this.params.synthType === 'RM') {
      // RM: Modulator changes amplitude of Carrier without DC offset
      // Output = Carrier * (Modulator * modAmp)
      this.modGain.gain.value = this.params.modAmp;
      
      const rmNode = this.ctx.createGain();
      rmNode.gain.value = 0; // No base gain!
      
      this.modOsc.connect(this.modGain);
      this.modGain.connect(rmNode.gain);
      
      this.carrierOsc.connect(rmNode);
      rmNode.connect(this.carrierGain);
      this.carrierGain.connect(this.filter);

    } else if (this.params.synthType === 'FM') {
      // FM: Modulator changes frequency of Carrier
      // Output = Carrier, where Carrier Freq = Base + Modulator * modAmp
      this.modGain.gain.value = this.params.modAmp * 1000; // Modulation index scaling
      
      this.modOsc.connect(this.modGain);
      this.modGain.connect(this.carrierOsc.frequency);
      
      this.carrierOsc.connect(this.carrierGain);
      this.carrierGain.connect(this.filter);
    }
  }

  midiToFreq(midi: number) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  start() {
    const now = this.ctx.currentTime;
    const { envA, envD, envS } = this.params;
    
    this.envGain.gain.cancelScheduledValues(now);
    this.envGain.gain.setValueAtTime(0, now);
    this.envGain.gain.linearRampToValueAtTime(1, now + envA);
    this.envGain.gain.linearRampToValueAtTime(envS, now + envA + envD);

    this.carrierOsc.start(now);
    this.modOsc.start(now);
    this.lfoOsc.start(now);
    this.noiseSource.start(now);
  }

  stop() {
    const now = this.ctx.currentTime;
    const { envR } = this.params;
    
    this.envGain.gain.cancelScheduledValues(now);
    this.envGain.gain.setValueAtTime(this.envGain.gain.value, now);
    this.envGain.gain.linearRampToValueAtTime(0, now + envR);

    this.carrierOsc.stop(now + envR);
    this.modOsc.stop(now + envR);
    this.lfoOsc.stop(now + envR);
    this.noiseSource.stop(now + envR);
  }

  updateParams(p: SynthParams) {
    this.params = p;
    const now = this.ctx.currentTime;

    this.carrierBaseFreq = this.midiToFreq(this.midiNote + p.carrierPitch);
    this.modBaseFreq = this.midiToFreq(this.midiNote + p.modPitch);
    
    this.carrierOsc.type = p.carrierWave;
    this.carrierOsc.frequency.setTargetAtTime(this.carrierBaseFreq, now, 0.01);
    this.carrierGain.gain.setTargetAtTime(p.carrierAmp, now, 0.01);
    
    this.modOsc.type = p.modWave;
    this.modOsc.frequency.setTargetAtTime(this.modBaseFreq, now, 0.01);

    if (p.synthType === 'FM') {
      this.modGain.gain.setTargetAtTime(p.modAmp * 1000, now, 0.01);
    } else {
      this.modGain.gain.setTargetAtTime(p.modAmp, now, 0.01);
    }

    this.lfoOsc.frequency.setTargetAtTime(p.lfoRate, now, 0.01);
    this.lfoGain.gain.setTargetAtTime(p.lfoDepth, now, 0.01);

    this.noiseGain.gain.setTargetAtTime(p.noiseAmp, now, 0.01);
    // Cannot change noise buffer easily without recreating node, but it's fine for simple adjustments

    this.filter.type = p.filterType;
    this.filter.frequency.setTargetAtTime(p.filterFc, now, 0.01);
    this.filter.Q.setTargetAtTime(p.filterQ, now, 0.01);
  }
}
