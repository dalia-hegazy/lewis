import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSizeStore } from '@/store/useSizeStore';
import { cn } from '@/utils/cn';
import { Accordion } from './Accordion';
import { MmField, Result, RulerIcon, Steps } from './parts';
import { CARD_MM, RING_RANGE, STRING_RANGE, nearestRing, ringSizes, type RingSize } from './sizes';

/** Step 1 calibrates CSS px per mm with a bank card; step 2 matches a ring to an on-screen circle. */
function OnScreenRing({ onMeasured }: { onMeasured: (r: RingSize) => void }) {
  const narrow = useMediaQuery('(max-width: 700px)');
  const side = narrow ? CARD_MM.short : CARD_MM.long;
  const range = narrow ? { min: 150, max: 370, initial: 300 } : { min: 200, max: 520, initial: 320 };
  const pxPerMm = useSizeStore((s) => s.pxPerMm);
  const setPxPerMm = useSizeStore((s) => s.setPxPerMm);

  const [measuring, setMeasuring] = useState(pxPerMm > 0);
  const [cardPx, setCardPx] = useState(pxPerMm > 0 ? Math.round(pxPerMm * side) : range.initial);
  const [dia, setDia] = useState<number>(RING_RANGE.initial);
  const ring = nearestRing(dia);

  const confirm = () => {
    setPxPerMm(cardPx / side);
    setMeasuring(true);
    onMeasured(ring);
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!measuring ? (
        <m.div key="cal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <p className="sg-step">
            <b>Step 1 of 2.</b> Screens differ in size, so first{' '}
            {narrow
              ? 'turn it upright, hold it flat on the screen and drag until the dashed box matches its short edge.'
              : 'hold any bank card flat on the screen and drag until the dashed box matches its width.'}
          </p>
          <div className="relative grid h-60 place-items-center overflow-hidden rounded-md border border-line bg-white">
            <div
              className={cn(
                'grid place-items-center rounded-lg border-[1.5px] border-dashed border-tan bg-wheat/14 text-[11px] tracking-[.14em] text-gd uppercase',
                narrow ? 'mt-5 aspect-[53.98/85.6] self-start' : 'aspect-[85.6/53.98]',
              )}
              style={{ width: cardPx }}
            >
              Bank card
            </div>
          </div>
          <input
            className="sg-range"
            type="range"
            min={range.min}
            max={range.max}
            step={1}
            value={cardPx}
            onChange={(e) => setCardPx(+e.target.value)}
            aria-label="Match the card width"
          />
          <div className="flex flex-wrap items-center justify-between gap-3.5">
            <span className="sg-step !m-0">Matches my card?</span>
            <button type="button" className="sg-btn" onClick={confirm}>
              Yes, next
            </button>
          </div>
        </m.div>
      ) : (
        <m.div key="meas" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <p className="sg-step">
            <b>Step 2 of 2.</b> Lay your ring on the circle and drag until the circle sits exactly inside the ring.
          </p>
          <div className="relative grid h-60 place-items-center overflow-hidden rounded-md border border-line bg-white">
            <div
              className="aspect-square rounded-full border-2 border-brass bg-[radial-gradient(circle,rgba(216,194,154,.18),transparent_70%)] shadow-[0_0_0_1px_rgba(184,144,47,.25)]"
              style={{ width: dia * pxPerMm }}
            />
          </div>
          <input
            className="sg-range"
            type="range"
            min={RING_RANGE.min}
            max={RING_RANGE.max}
            step={RING_RANGE.step}
            value={dia}
            onChange={(e) => {
              const d = +e.target.value;
              setDia(d);
              onMeasured(nearestRing(d));
            }}
            aria-label="Ring inner diameter"
          />
          <Result label="Your ring size" value={`EU ${ring.eu}`} sub={`US ${ring.us} · ${dia.toFixed(1)} mm`} />
          <p className="sg-step !mt-3">
            <button type="button" className="sg-link" onClick={() => setMeasuring(false)}>
              Re-match the card
            </button>
          </p>
        </m.div>
      )}
    </AnimatePresence>
  );
}

function StringMeasure({ onMeasured }: { onMeasured: (r: RingSize) => void }) {
  const [value, setValue] = useState('');
  const c = parseFloat(value);
  const valid = c >= STRING_RANGE.min && c <= STRING_RANGE.max;
  const ring = valid ? nearestRing(c / Math.PI) : null;
  return (
    <>
      <Steps
        items={[
          { icon: <><path d="M24 44V14a6 6 0 0 1 12 0v30" fill="none" stroke="#9C7A2E" strokeWidth="2" /><path d="M20 22c6-4 14-4 20 0" fill="none" stroke="#17130F" strokeWidth="2" /></>, text: '1. Wrap a string around the base of your finger' },
          { icon: <><path d="M6 23h48" stroke="#17130F" strokeWidth="2" /><path d="M40 15v16" stroke="#B8902F" strokeWidth="3" /></>, text: '2. Mark where it meets' },
          { icon: <RulerIcon />, text: '3. Measure it in millimetres' },
        ]}
      />
      <MmField
        id="sg-circ"
        label="Length of the string"
        value={value}
        onChange={(v) => {
          setValue(v);
          const n = parseFloat(v);
          if (n >= STRING_RANGE.min && n <= STRING_RANGE.max) onMeasured(nearestRing(n / Math.PI));
        }}
        min={STRING_RANGE.min}
        max={STRING_RANGE.max}
        step={0.5}
        placeholder="e.g. 54"
      />
      <Result show={!!ring} label="Your ring size" value={ring ? `EU ${ring.eu}` : ''} sub={ring ? `US ${ring.us} · ${(c / Math.PI).toFixed(1)} mm across` : ''} />
    </>
  );
}

export function RingPane() {
  const [hit, setHit] = useState<RingSize | null>(null);
  return (
    <div>
      <Accordion title="Use a ring you already own" hint="Place it on your screen and match the circle" defaultOpen>
        <OnScreenRing onMeasured={setHit} />
      </Accordion>
      <Accordion title="Measure with a string" hint="No ring at hand? Takes a minute">
        <StringMeasure onMeasured={setHit} />
      </Accordion>
      <Accordion title="Ring size chart" hint="Your size is highlighted once measured" defaultOpen>
        <table className="sg-tbl">
          <thead>
            <tr>
              <th>EU</th>
              <th>US</th>
              <th>Diameter</th>
              <th>Around</th>
            </tr>
          </thead>
          <tbody>
            {ringSizes.map((r) => (
              <tr key={r.us} data-hit={hit?.us === r.us}>
                <td>{r.eu}</td>
                <td>{r.us}</td>
                <td>{r.diameter.toFixed(1)} mm</td>
                <td>{r.circumference.toFixed(1)} mm</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-[13px] leading-[1.7] text-muted">Between two sizes? Pick the larger one. Fingers are a little bigger in the evening and in warm weather.</p>
      </Accordion>
    </div>
  );
}
