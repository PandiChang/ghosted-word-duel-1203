// input.js — the player's hands: physical keyboard, and the proof form.
// The on-screen letter keys are built by render.js; this file listens for
// real key presses (ignoring them while the proof box has focus, where
// typing belongs to the proof) and for the proof form's own controls.

export function attachInputs({ onLetter, onProof, onConcede }) {
  document.addEventListener('keydown', (event) => {
    if (event.target && event.target.id === 'proof-input') return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^[a-zA-Z]$/.test(event.key)) onLetter(event.key.toLowerCase());
  });

  const input = document.getElementById('proof-input');
  document.getElementById('proof-btn').addEventListener('click', () => onProof(input.value));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') onProof(input.value);
  });
  document.getElementById('concede-btn').addEventListener('click', () => onConcede());
}
