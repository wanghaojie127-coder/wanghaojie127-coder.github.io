// Audio is local, synthesized and opt-in. It never changes device volume.
const gameStage = (() => {
  const sound = document.querySelector('#soundSwitch');
  let audio;
  function play(notes, length = .12, interval = .072, type = 'sine') {
    if (!audio || sound.getAttribute('aria-pressed') !== 'true') return;
    notes.forEach((hz, i) => {
      const t = audio.currentTime + i * interval;
      const gain = audio.createGain();
      const oscillator = audio.createOscillator();
      oscillator.type = type;
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.043, t + .009);
      gain.gain.exponentialRampToValueAtTime(.0001, t + length);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(t);
      oscillator.stop(t + length);
    });
  }
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) sound.hidden = true;
  sound.onclick = async () => {
    audio ||= new Audio();
    await audio.resume();
    const active = sound.getAttribute('aria-pressed') === 'true';
    sound.setAttribute('aria-pressed', String(!active));
    play([523,784], .28);
  };
  document.querySelector('#quickOps').onclick = () => document.querySelector('#btnOps').click();
  return {play};
})();
