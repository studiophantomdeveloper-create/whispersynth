import { useState, useEffect, useRef } from 'react';
import { WebSynth } from './Synth';
import type { SynthParams, SynthType, Waveform, FilterMode, NoiseType } from './Synth';
import './index.css';
import { Settings2, Waves, Activity, Volume2, Sliders, Home, Speaker } from 'lucide-react';

const StudioMonitors = ({ analyser }: { analyser: AnalyserNode | null }) => {
  const wooferRefL = useRef<HTMLDivElement>(null);
  const wooferRefR = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!analyser) return;
    
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    let animationId: number;

    const draw = () => {
      animationId = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(dataArray);
      
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = (dataArray[i] - 128) / 128.0;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / bufferLength);
      // Extra visual bump scaling factor
      const scale = 1 + (rms * 2.5);
      
      if (wooferRefL.current && wooferRefR.current) {
        wooferRefL.current.style.transform = `scale(${scale})`;
        wooferRefR.current.style.transform = `scale(${scale})`;
      }
    };
    
    draw();
    return () => cancelAnimationFrame(animationId);
  }, [analyser]);

  return (
    <div className="studio-monitors-container">
      <div className="monitor">
        <div className="tweeter"></div>
        <div className="woofer">
           <div className="woofer-cone" ref={wooferRefL}></div>
        </div>
      </div>
      <div className="monitor">
        <div className="tweeter"></div>
        <div className="woofer">
           <div className="woofer-cone" ref={wooferRefR}></div>
        </div>
      </div>
    </div>
  );
};


const Knob = ({ 
  label, 
  value, 
  min, 
  max, 
  step = 0.01, 
  onChange 
}: { 
  label: string; 
  value: number; 
  min: number; 
  max: number; 
  step?: number;
  onChange: (val: number) => void;
}) => {
  const percentage = ((value - min) / (max - min));
  const degrees = percentage * 270;
  const rotation = -135 + degrees;

  return (
    <div className="control-group">
      <div className="knob-container" style={{ '--val': `${degrees}deg` } as React.CSSProperties}>
        <div 
          className="knob-visual" 
          style={{ transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}
        />
        <input 
          type="range" 
          min={min} 
          max={max} 
          step={step} 
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
        />
      </div>
      <label>{label}</label>
    </div>
  );
};

const defaultParams: SynthParams = {
  master: 0.8,
  carrierWave: 'triangle',
  carrierAmp: 0.5,
  carrierPitch: 0,
  modWave: 'sine',
  modAmp: 0.5,
  modPitch: 0,
  synthType: 'AM',
  noiseType: 'pink',
  noiseAmp: 0,
  lfoDepth: 0,
  lfoRate: 0,
  envA: 0.1,
  envD: 0.1,
  envS: 0.5,
  envR: 1,
  filterType: 'highpass',
  filterFc: 2000,
  filterQ: 1,
  reverbMix: 0.3,
};

function App() {
  const [params, setParams] = useState<SynthParams>(defaultParams);
  const synthRef = useRef<WebSynth | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [activeNote, setActiveNote] = useState<number | null>(null);
  const [synthType, setSynthType] = useState<SynthType>('AM');
  const [baseOctave, setBaseOctave] = useState<number>(4); // Default C4 (60)

  useEffect(() => {
    // Initialize synth on first user interaction
    const initSynth = () => {
      if (!synthRef.current) {
        const synth = new WebSynth(params);
        synthRef.current = synth;
        setAnalyser(synth.analyser);
      }
    };
    window.addEventListener('mousedown', initSynth, { once: true });
    window.addEventListener('keydown', initSynth, { once: true });
    return () => {
      window.removeEventListener('mousedown', initSynth);
      window.removeEventListener('keydown', initSynth);
    };
  }, []);

  const handleParamChange = (key: keyof SynthParams, value: any) => {
    const newParams = { ...params, [key]: value };
    setParams(newParams);
    if (synthRef.current) {
      synthRef.current.updateParams(newParams);
    }
  };

  const handleTypeChange = (type: SynthType) => {
    setSynthType(type);
    handleParamChange('synthType', type);
  };

  const handleNoteOn = (note: number) => {
    if (synthRef.current) {
      if (synthRef.current.ctx.state === 'suspended') {
        synthRef.current.ctx.resume();
      }
      synthRef.current.noteOn(note);
      setActiveNote(note);
    }
  };

  const handleNoteOff = (note: number) => {
    if (synthRef.current) {
      synthRef.current.noteOff(note);
      if (activeNote === note) {
        setActiveNote(null);
      }
    }
  };

  // Keyboard mapping
  useEffect(() => {
    const baseNote = (baseOctave + 1) * 12;
    const keyMap: Record<string, number> = {
      'a': baseNote, 'w': baseNote + 1, 's': baseNote + 2, 'e': baseNote + 3, 'd': baseNote + 4,
      'f': baseNote + 5, 't': baseNote + 6, 'g': baseNote + 7, 'y': baseNote + 8, 'h': baseNote + 9,
      'u': baseNote + 10, 'j': baseNote + 11, 'k': baseNote + 12, 'o': baseNote + 13, 'l': baseNote + 14,
      'p': baseNote + 15, ';': baseNote + 16, "'": baseNote + 17
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const note = keyMap[e.key.toLowerCase()];
      if (note !== undefined) {
        handleNoteOn(note);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const note = keyMap[e.key.toLowerCase()];
      if (note !== undefined) {
        handleNoteOff(note);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [params, baseOctave]);

  // Generate 2 octaves (25 keys)
  const generateNotes = () => {
    const keys = [];
    const startNote = (baseOctave + 1) * 12;
    for (let i = 0; i <= 24; i++) {
      const note = startNote + i;
      const noteInOctave = note % 12;
      const isBlack = [1, 3, 6, 8, 10].includes(noteInOctave);
      keys.push({ note, isBlack });
    }
    return keys;
  };
  const notes = generateNotes();

  return (
    <div className="app-wrapper">
      <StudioMonitors analyser={analyser} />
      
      <header className="app-header">
        <h1>WHISPER</h1>
        <p>Advanced Modulation Synthesizer</p>
      </header>

      <main className="synth-container">
        {/* Realistic I/O Panel */}
        <div className="io-panel">
          <div className="io-port">
            <div className="jack-socket power-socket"></div>
            <span className="io-label">POWER</span>
          </div>
          <div className="io-port">
            <div className="jack-socket midi-socket"></div>
            <span className="io-label">MIDI IN</span>
          </div>
          <div className="io-port">
            <div className="jack-socket midi-socket"></div>
            <span className="io-label">MIDI OUT</span>
          </div>
          <div className="io-port">
            <div className="jack-socket audio-socket"></div>
            <span className="io-label">L/MONO</span>
          </div>
          <div className="io-port">
            <div className="jack-socket audio-socket"></div>
            <span className="io-label">R</span>
          </div>
        </div>

        <div className="synth-type-selector">
          <button className={`type-btn ${synthType === 'AM' ? 'active' : ''}`} onClick={() => handleTypeChange('AM')}>AM</button>
          <button className={`type-btn ${synthType === 'RM' ? 'active' : ''}`} onClick={() => handleTypeChange('RM')}>RING MOD</button>
          <button className={`type-btn ${synthType === 'FM' ? 'active' : ''}`} onClick={() => handleTypeChange('FM')}>FM</button>
        </div>

      <div className="panels-grid">
        {/* ROW 1 */}
        <div className="panels-row">
          {/* CARRIER */}
          <div className="panel">
            <div className="panel-title"><Waves size={16} style={{display:'inline', marginRight: 5, verticalAlign:'sub'}} /> PORTADORA</div>
            <div className="controls-row">
              <div className="control-group">
                <label>ONDA</label>
                <select value={params.carrierWave} onChange={(e) => handleParamChange('carrierWave', e.target.value as Waveform)}>
                  <option value="triangle">Triangular</option>
                  <option value="sawtooth">Sierra</option>
                  <option value="square">Pulso</option>
                  <option value="sine">Seno</option>
                </select>
              </div>
              <Knob label="AMP" value={params.carrierAmp} min={0} max={1} onChange={(v) => handleParamChange('carrierAmp', v)} />
              <Knob label="FREC" value={params.carrierPitch} min={-12} max={12} step={1} onChange={(v) => handleParamChange('carrierPitch', v)} />
            </div>
          </div>

          {/* MODULATOR */}
          <div className="panel">
            <div className="panel-title"><Activity size={16} style={{display:'inline', marginRight: 5, verticalAlign:'sub'}} /> MODULADORA</div>
            <div className="controls-row">
              <div className="control-group">
                <label>ONDA</label>
                <select value={params.modWave} onChange={(e) => handleParamChange('modWave', e.target.value as Waveform)}>
                  <option value="sine">Seno</option>
                  <option value="triangle">Triangular</option>
                  <option value="sawtooth">Sierra</option>
                </select>
              </div>
              <Knob label="AMP" value={params.modAmp} min={0} max={1} onChange={(v) => handleParamChange('modAmp', v)} />
              <Knob label="FREC" value={params.modPitch} min={-12} max={12} step={1} onChange={(v) => handleParamChange('modPitch', v)} />
            </div>
          </div>

          {/* ENVELOPE */}
          <div className="panel">
            <div className="panel-title"><Sliders size={16} style={{display:'inline', marginRight: 5, verticalAlign:'sub'}} /> ENVOLVENTE AMP. PORT</div>
            <div className="controls-row">
              <Knob label="A" value={params.envA} min={0.05} max={1} onChange={(v) => handleParamChange('envA', v)} />
              <Knob label="D" value={params.envD} min={0} max={1} onChange={(v) => handleParamChange('envD', v)} />
              <Knob label="S" value={params.envS} min={0} max={1} onChange={(v) => handleParamChange('envS', v)} />
              <Knob label="R" value={params.envR} min={0} max={1} onChange={(v) => handleParamChange('envR', v)} />
            </div>
          </div>

        </div>

        {/* ROW 2 */}
        <div className="panels-row">
          {/* NOISE */}
          <div className="panel">
            <div className="panel-title"><Settings2 size={16} style={{display:'inline', marginRight: 5, verticalAlign:'sub'}} /> RUIDO</div>
            <div className="controls-row">
              <div className="control-group">
                <label>TIPO</label>
                <select value={params.noiseType} onChange={(e) => handleParamChange('noiseType', e.target.value as NoiseType)}>
                  <option value="pink">Rosa</option>
                  <option value="white">Blanco</option>
                </select>
              </div>
              <Knob label="AMP" value={params.noiseAmp} min={0} max={1} onChange={(v) => handleParamChange('noiseAmp', v)} />
            </div>
          </div>

          {/* FILTERS */}
          <div className="panel">
            <div className="panel-title"><Settings2 size={16} style={{display:'inline', marginRight: 5, verticalAlign:'sub'}} /> FILTROS</div>
            <div className="controls-row">
              <div className="control-group">
                <label>TIPO</label>
                <select value={params.filterType} onChange={(e) => handleParamChange('filterType', e.target.value as FilterMode)}>
                  <option value="highpass">HP</option>
                  <option value="notch">NOTCH</option>
                  <option value="bandpass">BP</option>
                </select>
              </div>
              <Knob label="FC" value={params.filterFc} min={20} max={20000} step={1} onChange={(v) => handleParamChange('filterFc', v)} />
              <Knob label="Q" value={params.filterQ} min={0.1} max={20} onChange={(v) => handleParamChange('filterQ', v)} />
            </div>
          </div>

          {/* LFO */}
          <div className="panel" style={{flexGrow: 0}}>
            <div className="panel-title"><Settings2 size={16} style={{display:'inline', marginRight: 5, verticalAlign:'sub'}} /> LFO</div>
            <div className="controls-row">
              <Knob label="PROF" value={params.lfoDepth} min={0} max={100} onChange={(v) => handleParamChange('lfoDepth', v)} />
              <Knob label="TASA" value={params.lfoRate} min={0} max={20} onChange={(v) => handleParamChange('lfoRate', v)} />
            </div>
          </div>

          {/* REVERB */}
          <div className="panel" style={{flexGrow: 0}}>
            <div className="panel-title"><Speaker size={16} style={{display:'inline', marginRight: 5, verticalAlign:'sub'}} /> REVERB</div>
            <div className="controls-row">
              <Knob label="MIX" value={params.reverbMix} min={0} max={1} onChange={(v) => handleParamChange('reverbMix', v)} />
            </div>
          </div>

          {/* MASTER */}
          <div className="panel" style={{flexGrow: 0}}>
            <div className="panel-title"><Volume2 size={16} style={{display:'inline', marginRight: 5, verticalAlign:'sub'}} /> MASTER</div>
            <div className="controls-row" style={{justifyContent: 'center'}}>
               <Knob label="VOL" value={params.master} min={0} max={1} onChange={(v) => handleParamChange('master', v)} />
            </div>
          </div>
        </div>
      </div>

      <div className="keyboard-wrapper">
        <button 
          className="octave-btn side-btn" 
          onClick={() => setBaseOctave(o => Math.max(1, o - 1))}
          title="Bajar Octava"
        >
          -
        </button>
        
        <div className="keyboard-container-inner">
          <div className="octave-label-floating">OCT {baseOctave}</div>
          <div className="keyboard" style={{width: '100%'}}>
            {notes.map((n, i) => (
              <div 
                key={i} 
                className={`key ${n.isBlack ? 'black' : 'white'} ${activeNote === n.note ? 'active' : ''}`}
                onMouseDown={() => handleNoteOn(n.note)}
                onMouseUp={() => handleNoteOff(n.note)}
                onMouseLeave={() => handleNoteOff(n.note)}
                onTouchStart={(e) => { e.preventDefault(); handleNoteOn(n.note); }}
                onTouchEnd={(e) => { e.preventDefault(); handleNoteOff(n.note); }}
              />
            ))}
          </div>
        </div>

        <button 
          className="octave-btn side-btn" 
          onClick={() => setBaseOctave(o => Math.min(7, o + 1))}
          title="Subir Octava"
        >
          +
        </button>
      </div>
        <p style={{textAlign: 'center', color: '#666', fontSize: '0.8rem', marginTop: '-0.5rem'}}>
          Use keys A-L to play (A = C{baseOctave}) or click/touch the keyboard above. Click anywhere first to initialize audio.
        </p>
      </main>

      <footer className="app-footer">
        <div className="social-links">
          <a href="https://phantomstudio-five.vercel.app/" aria-label="Home" className="home-link">
            <Home size={24} />
          </a>
        </div>
        <p>@ Grull Picture Web - Derechos Reservados - Juan Sanz</p>
      </footer>
    </div>
  );
}

export default App;
