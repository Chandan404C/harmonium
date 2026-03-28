// Harmonium Web App Sound Engine

const NoteFrequencies = {
    'C4': 261.63,
    'C#4': 277.18,
    'D4': 293.66,
    'D#4': 311.13,
    'E4': 329.63,
    'F4': 349.23,
    'F#4': 369.99,
    'G4': 392.00,
    'G#4': 415.30,
    'A4': 440.00,
    'A#4': 466.16,
    'B4': 493.88,
    'C5': 523.25,
    'C#5': 554.37,
    'D5': 587.33,
    'D#5': 622.25,
    'E5': 659.25
};

const KeyMap = {
    'a': 'C4',
    'w': 'C#4',
    's': 'D4',
    'e': 'D#4',
    'd': 'E4',
    'f': 'F4',
    't': 'F#4',
    'g': 'G4',
    'y': 'G#4',
    'h': 'A4',
    'u': 'A#4',
    'j': 'B4',
    'k': 'C5',
    'o': 'C#5',
    'l': 'D5',
    'p': 'D#5',
    ';': 'E5'
};

let audioCtx;
let masterGain;
const activeNotes = {};

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = audioCtx.createGain();
        
        const volumeControl = document.getElementById('volume');
        masterGain.gain.value = volumeControl.value;
        
        volumeControl.addEventListener('input', (e) => {
            masterGain.gain.value = e.target.value;
        });

        // Add a slight global compressor to prevent clipping when many keys are pressed
        const compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.value = -12;
        compressor.knee.value = 10;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.05;
        compressor.release.value = 0.25;

        masterGain.connect(compressor);
        compressor.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playTone(note) {
    const freq = NoteFrequencies[note];
    if (!freq) return null;

    const noteGain = audioCtx.createGain();
    noteGain.connect(masterGain);
    
    // Envelope for Harmonium (slower attack and release than typical piano)
    const now = audioCtx.currentTime;
    noteGain.gain.setValueAtTime(0, now);
    noteGain.gain.linearRampToValueAtTime(0.7, now + 0.08); // quick but soft attack
    noteGain.gain.linearRampToValueAtTime(0.5, now + 0.2); // settle to sustain level
    
    // Oscillator 1: Main Sawtooth
    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = freq;
    
    // Oscillator 2: Octave lower for body (mimics multiple reeds)
    const osc2 = audioCtx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = freq / 2;
    osc2.detune.value = 5; // slight chorusing
    
    // Oscillator 3: Adding a square wave for richness
    const osc3 = audioCtx.createOscillator();
    osc3.type = 'square';
    osc3.frequency.value = freq;
    osc3.detune.value = -4;

    // Filter to simulate wooden enclosure (removes harsh high frequencies)
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;
    filter.Q.value = 1;
    
    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(filter);
    filter.connect(noteGain);
    
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    
    return {
        stop: () => {
            const stopTime = audioCtx.currentTime;
            noteGain.gain.cancelScheduledValues(stopTime);
            noteGain.gain.setValueAtTime(noteGain.gain.value, stopTime);
            noteGain.gain.linearRampToValueAtTime(0, stopTime + 0.2); // gentle release
            
            osc1.stop(stopTime + 0.25);
            osc2.stop(stopTime + 0.25);
            osc3.stop(stopTime + 0.25);
        }
    };
}

function startNote(note) {
    if (activeNotes[note]) return; // Note already playing
    
    initAudio();
    
    // Visual feedback
    const keyElement = document.querySelector(`.key[data-note="${note}"]`);
    if (keyElement) {
        keyElement.classList.add('active');
    }
    
    // Audio feedback
    activeNotes[note] = playTone(note);
}

function stopNote(note) {
    if (!activeNotes[note]) return;
    
    // Visual feedback
    const keyElement = document.querySelector(`.key[data-note="${note}"]`);
    if (keyElement) {
        keyElement.classList.remove('active');
    }
    
    // Audio feedback
    activeNotes[note].stop();
    delete activeNotes[note];
}

// Mouse and Touch Events
const keys = document.querySelectorAll('.key');
keys.forEach(key => {
    const note = key.dataset.note;
    
    const handleStart = (e) => {
        // Prevent default to avoid simulating mouse down on touch
        if(e.type === 'touchstart') e.preventDefault();
        startNote(note);
    };
    
    const handleEnd = (e) => {
        if(e.type === 'touchend' || e.type === 'touchcancel') e.preventDefault();
        stopNote(note);
    };

    key.addEventListener('mousedown', handleStart);
    key.addEventListener('mouseup', handleEnd);
    key.addEventListener('mouseleave', handleEnd);
    
    key.addEventListener('touchstart', handleStart);
    key.addEventListener('touchend', handleEnd);
    key.addEventListener('touchcancel', handleEnd);
});

// Keyboard Events
window.addEventListener('keydown', (e) => {
    // Avoid re-triggering if key is held down
    if (e.repeat) return;
    
    const note = KeyMap[e.key.toLowerCase()];
    if (note) {
        startNote(note);
    }
});

window.addEventListener('keyup', (e) => {
    const note = KeyMap[e.key.toLowerCase()];
    if (note) {
        stopNote(note);
    }
});
