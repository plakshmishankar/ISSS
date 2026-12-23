function Tower() {
  return (
    <g fill="#9d492d">
      <path d="M-65 0v-60H65V0M-37-225q0-24 37-24t37 24" />
      {Array.from({ length: 8 }, (_, i) => {
        const w = 63 - i * 4;
        return (
          <g key={i} transform={"translate(0 " + (-53 - i * 23) + ")"}>
            <rect x={-w} y="-20" width={2 * w} height="21" />
            <path
              fill="#d98749"
              d={
                "M" + (-w - 6) + " 0h" + (2 * w + 12) + "l-6 6h" + -2 * w + "Z"
              }
            />
            {Array.from({ length: 7 }, (_, j) => (
              <path
                key={j}
                transform={"translate(" + (j - 3) * w * 0.28 + " 0)"}
                fill="#f3af63"
                d="M-3-3v-8l3-5 3 5v8Z"
              />
            ))}
            <path d="M-11 0v-13L0-24l11 11V0" fill="#753929" />
          </g>
        );
      })}
      {[-30, -20, -10, 0, 10, 20, 30].map((x) => (
        <path
          key={x}
          transform={"translate(" + x + " -245)"}
          d="M-3 3v-8l3-6 3 6v8Z"
        />
      ))}
      <path fill="#482e23" d="M-16 0v-38q16-21 32 0V0" />
    </g>
  );
}
function Palm({ x, s }: { x: number; s: number }) {
  return (
    <g transform={"translate(" + x + " 435) scale(" + s + ")"} fill="#264943">
      <path d="M0 0Q-25-100 0-190Q-15-100 10 0" />
      {[-92, -54, -20, 22, 55, 96, 135, -135].map((a) => (
        <path
          key={a}
          transform={"translate(0 -186) rotate(" + a + ")"}
          d="M0 0Q34-58 81-19L63-23l-2-6-2 6-14 1-4-7 1 8-14 6-6-5 2 7Z"
        />
      ))}
    </g>
  );
}
export default function Landscape() {
  return (
    <svg className="art" aria-hidden="true" viewBox="0 0 760 490">
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffdc8a" />
          <stop offset="1" stopColor="#ef944e" />
        </linearGradient>
      </defs>
      <circle cx="437" cy="248" r="189" fill="url(#sun)" />
      {[198, 209, 221].map((r) => (
        <circle
          key={r}
          cx="437"
          cy="248"
          r={r}
          fill="none"
          stroke="#e8ab57"
          opacity=".6"
          strokeDasharray={r === 209 ? "2 7" : "none"}
        />
      ))}
      <path
        fill="#edbc78"
        d="M0 399Q115 348 197 279L245 303 365 227 493 305 650 202 760 261V490H0"
      />
      <path
        fill="#cf7847"
        d="M0 429L214 320 271 333 415 280 507 313 698 239 760 269V490H0"
      />
      <path fill="#39605a" d="M0 470Q132 331 303 370T760 289V490H0" />
      <g transform="translate(446 407) scale(1.22)">
        <Tower />
      </g>
      <g transform="translate(290 407) scale(.5)">
        <Tower />
      </g>
      <path fill="#863e27" d="M185 415v-40h430v40" />
      <path stroke="#f6bd70" strokeWidth="5" d="M180 375h440" />
      <Palm x={618} s={1.42} />
      <Palm x={705} s={1.08} />
      <Palm x={199} s={0.75} />
      <path d="M0 490Q118 391 221 419T478 407T760 355V490" fill="#143f3c" />
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d="M0 0q11-3 17 6Q23-7 36-6"
          transform={"translate(" + (170 + i * 43) + " " + (160 - i * 19) + ")"}
          stroke="#633926"
          fill="none"
          strokeWidth="3"
        />
      ))}
    </svg>
  );
}
