const DIGITS = "0123456789".split("");

/** A figure whose digits roll to the new value. `value` is the text already formatted the way the page shows it
 * ("1,25,000", "82%", "12 min"), so the grouping is the page's own. A screen reader hears the plain text. */
export function Odometer({ value }) {
  const chars = [...String(value ?? "")];
  return (
    <span className="mo-odo">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {chars.map((c, i) => {
          const key = chars.length - i; // counted from the right, so the units digit stays the units digit
          return c >= "0" && c <= "9"
            ? <span key={key} className="mo-digit"><span className="mo-reel" style={{ transform: `translateY(${-c}em)` }}>{DIGITS.map((d) => <i key={d}>{d}</i>)}</span></span>
            : <span key={`${key}${c}`}>{c}</span>;
        })}
      </span>
    </span>
  );
}
