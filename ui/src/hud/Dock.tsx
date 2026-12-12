import { useEffect, useState, type CSSProperties } from 'react';
import { streetLabel } from '../../../src/domain/compass.ts';
import type { UiPushes } from '../../../src/shared/protocol.ts';
import { onPush } from '../nui.ts';
import { Status } from './Status.tsx';
import './location.css';

type Location = UiPushes['hud:location'];
type Waypoint = UiPushes['hud:waypoint'];

/** The HUD's pushes every part listens to: shown, radar and compass, location, waypoint. */
function useHud() {
  const [visible, setVisible] = useState(false);
  const [minimap, setMinimap] = useState<UiPushes['hud:minimap'] | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [waypoint, setWaypoint] = useState<Waypoint>(null);
  useEffect(() => {
    const offs = [
      onPush('hud:visible', (push) => setVisible(push.visible)),
      onPush('hud:minimap', setMinimap),
      onPush('hud:location', setLocation),
      onPush('hud:waypoint', setWaypoint),
      onPush('ui:reset', () => {
        setVisible(false);
        setWaypoint(null);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, []);
  return { visible, minimap, location, waypoint };
}

/**
 * Sandbox places the HUD from the minimap's box: right of it while the radar shows, at its left edge otherwise, its
 * bottom on the box's bottom.
 */
function dockPlace(minimap: UiPushes['hud:minimap'] | null): CSSProperties | undefined {
  if (!minimap) return undefined;
  const { anchor, radar } = minimap;
  return {
    left: `${((radar ? anchor.rightX + 0.0055 : anchor.leftX + 0.0045) * 100).toFixed(3)}vw`,
    bottom: `${((1 - anchor.bottomY) * 100).toFixed(3)}vh`,
  };
}

/** Bottom left (moodboard `hud`): the location panel over the status bars, beside the radar when it shows. */
export function HudDock() {
  const { visible, minimap, location, waypoint } = useHud();
  return (
    <>
      <div
        className={`ov-dock ${visible ? '' : 'ov-dock--hidden'}`}
        style={dockPlace(minimap)}
        aria-hidden={!visible}
      >
        {location && (
          <div className="ov-location">
            <div className="ov-location__main">
              <div className="ov-location__street ov-display">
                {streetLabel(location.street, location.cross)}
              </div>
              <div className="ov-location__sub ov-display">
                {location.area} · {location.time}
              </div>
            </div>
            <div className="ov-location__side">
              <span className="ov-location__chip ov-display">{location.direction}</span>
              {waypoint && (
                <span className="ov-location__chip ov-location__chip--way ov-display">
                  {waypoint.miles} mi
                </span>
              )}
            </div>
          </div>
        )}
        <Status />
      </div>
      {visible && minimap?.compass && location && (
        <Compass heading={location.heading} direction={location.direction} waypoint={waypoint} />
      )}
    </>
  );
}

const SPAN = 120;
const LABELS: Record<number, string> = {
  0: 'N',
  45: 'NE',
  90: 'E',
  135: 'SE',
  180: 'S',
  225: 'SW',
  270: 'W',
  315: 'NW',
};

/** Sandbox's compass in a vehicle: a tape of the 120° ahead (moodboard: top centre), the bearing below. */
function Compass({
  heading,
  direction,
  waypoint,
}: {
  heading: number;
  direction: string;
  waypoint: Waypoint;
}) {
  const marks: { deg: number; at: number }[] = [];
  const first = Math.ceil((heading - SPAN / 2) / 15) * 15;
  for (let deg = first; deg <= heading + SPAN / 2; deg += 15)
    marks.push({ deg: ((deg % 360) + 360) % 360, at: (deg - heading) / SPAN + 0.5 });
  const way = waypoint ? Math.min(1, Math.max(0, waypoint.offset / SPAN + 0.5)) : null;
  return (
    <div className="ov-compass">
      <div className="ov-compass__tape ov-display">
        {marks.map((mark) => (
          <span
            key={mark.deg}
            className={LABELS[mark.deg] ? 'ov-compass__label' : 'ov-compass__tick'}
            style={{ left: `${mark.at * 100}%` }}
          >
            {LABELS[mark.deg] ?? ''}
          </span>
        ))}
        {way !== null && <span className="ov-compass__way" style={{ left: `${way * 100}%` }} />}
      </div>
      <span className="ov-compass__bearing ov-display">
        {heading}° {direction}
      </span>
    </div>
  );
}
