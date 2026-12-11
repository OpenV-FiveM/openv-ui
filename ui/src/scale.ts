/** One root scale from the game resolution (docs/03 §A.5 rule 5): 16px at 1080 lines, kept within 12–32px. */
export function watchScale(): void {
  const apply = () => {
    const size = Math.min(32, Math.max(12, (window.innerHeight / 1080) * 16));
    document.documentElement.style.fontSize = `${size}px`;
  };
  apply();
  window.addEventListener('resize', apply);
}
