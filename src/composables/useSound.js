import { ref } from 'vue'

export function useSound() {
  const audioContext = ref(null)
  const enabled = ref(true)
  const initialized = ref(false)

  function init() {
    if (initialized.value) return
    try {
      audioContext.value = new (window.AudioContext || window.webkitAudioContext)()
      initialized.value = true
    } catch (e) {
      console.log('Web Audio API not supported')
    }
  }

  function resume() {
    if (audioContext.value && audioContext.value.state === 'suspended') {
      audioContext.value.resume()
    }
  }

  function toggle() {
    enabled.value = !enabled.value
    return enabled.value
  }

  function playTone(freq, duration, type = 'sine', volume = 0.3) {
    if (!enabled.value || !audioContext.value) return
    const osc = audioContext.value.createOscillator()
    const gain = audioContext.value.createGain()
    osc.connect(gain)
    gain.connect(audioContext.value.destination)
    osc.frequency.value = freq
    osc.type = type
    gain.gain.setValueAtTime(volume, audioContext.value.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, audioContext.value.currentTime + duration)
    osc.start(audioContext.value.currentTime)
    osc.stop(audioContext.value.currentTime + duration)
  }

  function playNoise(duration, volume = 0.1) {
    if (!enabled.value || !audioContext.value) return
    const bufferSize = audioContext.value.sampleRate * duration
    const buffer = audioContext.value.createBuffer(1, bufferSize, audioContext.value.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1
    }
    const noise = audioContext.value.createBufferSource()
    noise.buffer = buffer
    const gain = audioContext.value.createGain()
    noise.connect(gain)
    gain.connect(audioContext.value.destination)
    gain.gain.setValueAtTime(volume, audioContext.value.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, audioContext.value.currentTime + duration)
    noise.start()
  }

  function playMove() {
    playTone(300, 0.05, 'square', 0.15)
  }

  function playRotate() {
    playTone(500, 0.08, 'sine', 0.2)
    setTimeout(() => playTone(600, 0.06, 'sine', 0.15), 30)
  }

  function playLand() {
    playTone(150, 0.1, 'triangle', 0.3)
    playNoise(0.05, 0.15)
  }

  function playHardDrop() {
    playTone(100, 0.15, 'triangle', 0.4)
    playNoise(0.1, 0.25)
    setTimeout(() => playTone(80, 0.1, 'triangle', 0.2), 50)
  }

  function playClear() {
    const notes = [523, 659, 784, 1047]
    notes.forEach((freq, i) => {
      setTimeout(() => playTone(freq, 0.12, 'sine', 0.25), i * 60)
    })
  }

  function playMultiClear(lines) {
    const baseFreq = 400 + lines * 100
    for (let i = 0; i < lines; i++) {
      setTimeout(() => {
        playTone(baseFreq + i * 100, 0.15, 'sine', 0.3)
        playTone(baseFreq + i * 150, 0.15, 'triangle', 0.2)
      }, i * 80)
    }
  }

  function playCombo(comboCount) {
    const baseFreq = 600 + comboCount * 50
    playTone(baseFreq, 0.1, 'sine', 0.25)
    setTimeout(() => playTone(baseFreq * 1.5, 0.15, 'sine', 0.3), 50)
    setTimeout(() => playTone(baseFreq * 2, 0.2, 'sine', 0.2), 100)
  }

  function playStart() {
    const notes = [262, 330, 392, 523]
    notes.forEach((freq, i) => {
      setTimeout(() => {
        playTone(freq, 0.15, 'sine', 0.25)
        playTone(freq * 2, 0.1, 'sine', 0.15)
      }, i * 100)
    })
  }

  function playGameOver() {
    const notes = [392, 330, 262, 196]
    notes.forEach((freq, i) => {
      setTimeout(() => playTone(freq, 0.2, 'sine', 0.3), i * 150)
    })
  }

  return {
    init,
    resume,
    toggle,
    playMove,
    playRotate,
    playLand,
    playHardDrop,
    playClear,
    playMultiClear,
    playCombo,
    playStart,
    playGameOver,
    enabled
  }
}
