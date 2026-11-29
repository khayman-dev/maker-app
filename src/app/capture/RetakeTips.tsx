/**
 * Tips for photos a pattern can be read from (CAP-7). Shown when a read
 * fails or finds no charts, since retaking the photos is the way forward:
 * charts aren't typed in by hand (product owner, 2026-11-29).
 */
export function RetakeTips() {
  return (
    <ul className="list-disc pl-5 text-small">
      <li>Lay the sleeve flat on a plain surface that contrasts with it, such as a dark table for a light sleeve.</li>
      <li>Use bright, even light, such as daylight near a window. Avoid shadows across the sleeve, and turn the flash off to avoid glare.</li>
      <li>Hold the phone straight above the sleeve, so the edges look square, and fill the screen with it.</li>
      <li>Take the front and back as separate photos. For instruction sheets, take one page per photo.</li>
      <li>Tap the charts on the screen to focus before you take the photo, and check the small print is sharp.</li>
    </ul>
  );
}
