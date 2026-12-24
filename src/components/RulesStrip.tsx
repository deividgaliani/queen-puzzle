function MiniX({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x - 2.2} ${y - 2.2}L${x + 2.2} ${y + 2.2}M${x + 2.2} ${y - 2.2}L${x - 2.2} ${y + 2.2}`}
      stroke="#26201D"
      strokeOpacity="0.6"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  );
}

export function RulesStrip() {
  return (
    <section className="rules-strip" aria-label="Regras do jogo">
      <div className="rule-card">
        <svg className="rule-diagram" viewBox="0 0 36 36" aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="6" fill="#F4A6A6" stroke="#2D2622" strokeWidth="1.8" />
          <line x1="12.66" y1="2" x2="12.66" y2="34" stroke="#2D2622" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="23.33" y1="2" x2="23.33" y2="34" stroke="#2D2622" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="2" y1="12.66" x2="34" y2="12.66" stroke="#2D2622" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="2" y1="23.33" x2="34" y2="23.33" stroke="#2D2622" strokeOpacity="0.2" strokeWidth="1" />
          <circle cx="18" cy="18" r="3.8" fill="#221D1A" />
          <MiniX x={7.3} y={7.3} />
          <MiniX x={18} y={7.3} />
          <MiniX x={28.7} y={7.3} />
          <MiniX x={7.3} y={18} />
          <MiniX x={28.7} y={18} />
          <MiniX x={7.3} y={28.7} />
          <MiniX x={18} y={28.7} />
          <MiniX x={28.7} y={28.7} />
        </svg>
        <p className="rule-text">1 bolinha por cor</p>
      </div>

      <div className="rule-card">
        <svg className="rule-diagram" viewBox="0 0 36 36" aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="6" fill="#F2ECE3" stroke="#2D2622" strokeWidth="1.8" />
          <rect x="2" y="12.66" width="32" height="10.67" fill="#9EC2F2" fillOpacity="0.55" />
          <rect x="12.66" y="2" width="10.67" height="32" fill="#9EC2F2" fillOpacity="0.55" />
          <line x1="12.66" y1="2" x2="12.66" y2="34" stroke="#2D2622" strokeOpacity="0.22" strokeWidth="1" />
          <line x1="23.33" y1="2" x2="23.33" y2="34" stroke="#2D2622" strokeOpacity="0.22" strokeWidth="1" />
          <line x1="2" y1="12.66" x2="34" y2="12.66" stroke="#2D2622" strokeOpacity="0.22" strokeWidth="1" />
          <line x1="2" y1="23.33" x2="34" y2="23.33" stroke="#2D2622" strokeOpacity="0.22" strokeWidth="1" />
          <circle cx="18" cy="18" r="3.8" fill="#221D1A" />
          <MiniX x={18} y={7.3} />
          <MiniX x={18} y={28.7} />
          <MiniX x={7.3} y={18} />
          <MiniX x={28.7} y={18} />
        </svg>
        <p className="rule-text">1 bolinha por linha e coluna</p>
      </div>

      <div className="rule-card">
        <svg className="rule-diagram" viewBox="0 0 36 36" aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="6" fill="#F2ECE3" stroke="#2D2622" strokeWidth="1.8" />
          <rect x="2" y="2" width="32" height="32" rx="6" fill="#F4E285" fillOpacity="0.4" />
          <line x1="12.66" y1="2" x2="12.66" y2="34" stroke="#2D2622" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="23.33" y1="2" x2="23.33" y2="34" stroke="#2D2622" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="2" y1="12.66" x2="34" y2="12.66" stroke="#2D2622" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="2" y1="23.33" x2="34" y2="23.33" stroke="#2D2622" strokeOpacity="0.2" strokeWidth="1" />
          <circle cx="18" cy="18" r="3.8" fill="#221D1A" />
          <MiniX x={7.3} y={7.3} />
          <MiniX x={18} y={7.3} />
          <MiniX x={28.7} y={7.3} />
          <MiniX x={7.3} y={18} />
          <MiniX x={28.7} y={18} />
          <MiniX x={7.3} y={28.7} />
          <MiniX x={18} y={28.7} />
          <MiniX x={28.7} y={28.7} />
        </svg>
        <p className="rule-text">Bolinhas não podem se tocar</p>
      </div>
    </section>
  );
}
