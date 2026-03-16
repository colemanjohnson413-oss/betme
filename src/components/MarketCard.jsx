import './MarketCard.css';

export default function MarketCard({ market, selected, onSelect, onSend, onDetails }) {
  return (
    <div
      className={`market-card${selected ? ' selected' : ''}`}
      onClick={() => onSelect(market)}
    >
      <div className="market-card-header">
        <div className="market-card-title">{market.title}</div>
        <div className="market-card-price">{market.price}</div>
      </div>

      <div className="market-bar-bg">
        <div className="market-bar-fill" style={{ width: `${market.yes}%` }} />
      </div>

      <div className="market-card-footer">
        <span>
          <span className="yes-pct">YES {market.yes}%</span>
          {' · '}
          <span className="no-pct">NO {100 - market.yes}%</span>
        </span>
        <span>Vol {market.vol} · Closes {market.closes}</span>
      </div>

      <div className="market-card-actions">
        <button
          className="btn btn-primary btn-sm"
          onClick={e => { e.stopPropagation(); onSend(market); }}
        >
          Bet with Friend →
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={e => { e.stopPropagation(); onDetails(market); }}
        >
          Details
        </button>
      </div>
    </div>
  );
}
