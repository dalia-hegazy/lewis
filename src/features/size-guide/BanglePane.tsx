import { useState } from 'react';
import { Accordion } from './Accordion';
import { MmField, Result, RulerIcon, Steps } from './parts';
import { HAND_RANGE, bangleFor, bangleSizes } from './sizes';

export function BanglePane() {
  const [value, setValue] = useState('');
  const h = parseFloat(value);
  const valid = h >= HAND_RANGE.min && h <= HAND_RANGE.max;
  const size = valid ? bangleFor(h) : null;
  return (
    <div>
      <Accordion title="Measure your hand" hint="A bangle has to slide over your hand, not your wrist" defaultOpen>
        <Steps
          items={[
            { icon: <><path d="M18 44V22c0-8 4-14 12-14s12 6 12 14v22" fill="none" stroke="#9C7A2E" strokeWidth="2" /><path d="M14 26c10 5 22 5 32 0" fill="none" stroke="#17130F" strokeWidth="2" /></>, text: '1. Bring your thumb and little finger together' },
            { icon: <><ellipse cx="30" cy="23" rx="22" ry="8" fill="none" stroke="#17130F" strokeWidth="2" /><path d="M48 18v10" stroke="#B8902F" strokeWidth="3" /></>, text: '2. Wrap a tape around the widest part of the hand' },
            { icon: <RulerIcon />, text: '3. Note the length in millimetres' },
          ]}
        />
        <MmField id="sg-hand" label="Around your hand" value={value} onChange={setValue} min={HAND_RANGE.min} max={HAND_RANGE.max} step={1} placeholder="e.g. 190" />
        <Result show={!!size} label="Your bangle size" value={size?.size ?? ''} sub={`for a ${Math.round(h)} mm hand`} />
      </Accordion>
      <Accordion title="Bangle size chart" hint="Inner diameter of the bangle" defaultOpen>
        <table className="sg-tbl">
          <thead>
            <tr>
              <th>Size</th>
              <th>Inner diameter</th>
              <th>Fits hands around</th>
            </tr>
          </thead>
          <tbody>
            {bangleSizes.map((b) => (
              <tr key={b.size} data-hit={size?.size === b.size}>
                <td>{b.size}</td>
                <td>{b.inner}</td>
                <td>{b.fits}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-[13px] leading-[1.7] text-muted">Prefer a looser fall on the wrist? Go one size up.</p>
      </Accordion>
    </div>
  );
}
