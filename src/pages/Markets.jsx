import { useState, useMemo } from 'react';
import { MARKETS } from '../data';
import MarketCard from '../components/MarketCard';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import './Markets.css';

const CATEGORIES = ['all', 'crypto', 'politics', 'economics', 'tech', 'sports'];

export default function Markets({ onSelectAndSend }) {
  const showToast = useToast();
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery]   = useState('');
  const [selectedMarket, setSelectedMarket] = useState(null);
  const [detailMarket, setDetailMarket]     = useState(null);

  const filteredMarkets = useMemo(() => {
    return MARKETS.filter(m => {
      const matchesCat = activeFilter === 'all' || m.cat === activeFilter;
      const matchesSearch = m.title.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [activeFilter, searchQuery]);

  const handleSelect = (market) => {
    setSelectedMarket(market);
    showToast(`Market selected!`, 'warning');
  };

  const handleSend = (market) => {
    onSelectAndSend(market);
  };

  return (
    <div className="page-container">
      <h1>Kalshi Markets</h1>
      <p className="page-subtitle">Live prediction markets · Pick one to bet on with a friend</p>

      <div className="tag-row">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            className={`filter-tag${activeFilter === cat ? ' active' : ''}`}
            onClick={() => setActiveFilter(cat)}
          >
            {cat.charAt(0).toUpperCase() + cat.slice(1)}
          </button>
        ))}
      </div>

      <div className="market-search">
        <span className="search-icon">⌕</span>
        <input
          type="text"
          placeholder="Search markets..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="market-list">
        {filteredMarkets.length === 0 ? (
          <div style={{ color: 'var(--muted)', padding: '32px 0', textAlign: 'center' }}>
            No markets match your search.
          </div>
        ) : (
          filteredMarkets.map(m => (
            <MarketCard
              key={m.id}
              market={m}
              selected={selectedMarket?.id === m.id}
              onSelect={handleSelect}
              onSend={handleSend}
              onDetails={setDetailMarket}
            />
          ))
        )}
      </div>

      {/* Market Detail Modal */}
      <Modal
        isOpen={!!detailMarket}
        onClose={() => setDetailMarket(null)}
        title={detailMarket?.title}
        subtitle={detailMarket ? `${detailMarket.cat.charAt(0).toUpperCase() + detailMarket.cat.slice(1)} · Closes ${detailMarket.closes} · Volume ${detailMarket.vol}` : ''}
      >
        {detailMarket && (
          <div>
            <div className="modal-market-odds">
              <div className="modal-odds-row">
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>Current odds</span>
                <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--accent)', fontSize: 18 }}>
                  {detailMarket.price}
                </span>
              </div>
              <div className="market-bar-bg" style={{ height: 10 }}>
                <div className="market-bar-fill" style={{ width: `${detailMarket.yes}%` }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12 }}>
                <span style={{ color: 'var(--green)' }}>YES {detailMarket.yes}%</span>
                <span style={{ color: 'var(--red)' }}>NO {100 - detailMarket.yes}%</span>
              </div>
            </div>
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: '16px 0' }}>
              Sourced from Kalshi · Prices update in real time as the market trades
            </p>
            <button
              className="btn btn-primary btn-full"
              onClick={() => { handleSend(detailMarket); setDetailMarket(null); }}
            >
              Challenge a Friend on This →
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
