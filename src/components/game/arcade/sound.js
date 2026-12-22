// ============================================================================
// EFEITOS SONOROS (opcionais, desligados por padrão)
// Tons gerados pelo navegador (Web Audio), sem arquivos de áudio.
// O áudio só é criado depois que o jogador liga o som (exigência dos navegadores).
// ============================================================================

export function createSound() {
  let context = null;
  let enabled = false;

  return {
    get enabled() {
      return enabled;
    },
    setEnabled(next) {
      enabled = Boolean(next);
      if (!enabled) return;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) { enabled = false; return; }
      context = context || new AudioContext();
      context.resume?.();
    },
    // Um tom curto. delay em segundos (agendado no próprio áudio, sem temporizadores).
    note(frequency, duration = 0.1, type = "sine", delay = 0) {
      if (!enabled || !context) return;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + delay;
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.065, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    },
    close() {
      enabled = false;
      context?.close?.().catch(() => {});
      context = null;
    },
  };
}
