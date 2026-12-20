/** A tick that draws itself inside a ring: the ring grows in, then the tick is wiped on. */
export const Check = ({ className = "" }) => (
  <svg className={`mo-check ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true">
    <circle className="mo-check-ring" cx="12" cy="12" r="10" />
    <path className="mo-check-tick" d="M7 12.5l3.3 3.3L17 9" />
  </svg>
);
