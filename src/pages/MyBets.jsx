import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import { MARKETS } from '../data';
import './MyBets.css';

const STATUS_CONFIG = {
  active:       { dot: 'var(--green)',  badge: 'badge-green',  label: 'Active'       },
  pending:      { dot: 'var(--accent)', badge: 'badge-yellow', label: 'Awaiting'     },
  claiming:     { dot: 'var(--accent)', badge: 'badge-yellow', label: 'Claiming'     },
  disputed:     { dot: 'var(--red)',    badge: 'badge-red',    label: 'Disputed'     },
  won:          { dot: 'var(--green)',  badge: 'badge-green',  label: 'Resolved'     },
  lost:         { dot: 'var(--red)',    badge: 'badge-red',    label: 'Lost'         },
  declined:     { dot: 'var(--muted)',  badge: 'badge-muted',  label: 'Declined'     },
  don_pending:  { dot: 'var(--accent)', badge: 'badge-yellow', label: 'D-o-N Offer'  },
  don_declined: { dot: 'var(--muted)',  badge: 'badge-muted',  label: 'Offer Declined'},
};

const FILTERS = ['all', 'active', 'pending', 'won', 'disputed'];

function timeRemaining(claimedAt) {
  const deadline  = new Date(claimedAt).getTime() + 48 * 60 * 60 * 1000;
  const remaining = deadline - Date.now();
  if (remaining <= 0) return 'Resolving…';
  const hrs  = Math.floor(remaining / (1000 * 60 * 60));
  const mins = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
  return `${hrs}h ${mins}m`;
}

function BetRow({ bet, userId, onClaim, onConfirm, onDispute, onDoubleOrNothing, onAcceptDon, onDeclineDon }) {
  const cfg        = STATUS_CONFIG[bet.status] ?? STATUS_CONFIG.active;
  const isCreator  = bet.creator_id === userId;
  const opponent   = isCreator ? bet.opponent : bet.creator;
  const opponentName = opponent?.display_name || opponent?.username || 'Unknown';
  const side       = isCreator ? bet.creator_side : (bet.creator_side === 'YES' ? 'NO' : 'YES');

  const iLost = bet.status === 'won' && bet.winner_id != null && bet.winner_id !== userId;
  const iWon  = bet.status === 'won' && bet.winner_id === userId;

  const amount = (() => {
    if (bet.status === 'won') return bet.winner_id === userId ? Number(bet.stake) : -Number(bet.stake);
    if (bet.status === 'lost') return -Number(bet.stake);
    return Number(bet.stake);
  })();
  const isPositive = amount >= 0;

  const claimedWinnerName = bet.claimed_winner_id === userId
    ? 'You'
    : (opponent?.display_name || opponent?.username || 'Opponent');

  return (
    <div className="bet-row-wrap">
      <div className="bet-row">
        <div className="bet-row-dot" style={{ background: cfg.dot }} />
        <div className="bet-row-info">
          <div className="bet-row-title">
            {bet.parent_bet_id && <span className="don-badge">2x</span>}
            {bet.market_title}
          </div>
          <div className="bet-row-sub">
            vs. <strong>{opponentName}</strong> · You bet {side} · {bet.source === 'kalshi' ? 'Kalshi market' : 'Custom bet'}
            {' · '}
            {bet.payment_type === 'on_result'
              ? <span style={{ color: 'var(--accent)' }}>Pay on result</span>
              : <span style={{ color: 'var(--muted)' }}>Escrow</span>}
          </div>
        </div>
        <span className={`badge ${cfg.badge}`}>{cfg.label}</span>
        <div className="bet-row-amount" style={{ color: isPositive ? 'var(--accent)' : 'var(--red)' }}>
          {isPositive ? `$${amount}` : `-$${Math.abs(amount)}`}
        </div>
      </div>

      {/* Creator: claim outcome on active bets */}
      {bet.status === 'active' && isCreator && (
        <div className="bet-action-panel">
          <span className="action-hint">Settled? Claim the outcome to start the resolution process.</span>
          <button className="btn btn-ghost btn-sm" onClick={() => onClaim(bet)}>Claim Outcome</button>
        </div>
      )}

      {/* Creator waiting on claim confirmation */}
      {bet.status === 'claiming' && isCreator && (
        <div className="bet-action-panel claiming">
          <span className="claiming-text">
            You claimed <strong>{claimedWinnerName}</strong> won · Opponent has{' '}
            <strong>{timeRemaining(bet.claimed_at)}</strong> to dispute
          </span>
        </div>
      )}

      {/* Opponent needs to confirm or dispute */}
      {bet.status === 'claiming' && !isCreator && (
        <div className="bet-action-panel dispute">
          <span className="dispute-text">
            <strong>{bet.creator?.display_name || bet.creator?.username}</strong> claims{' '}
            <strong>{claimedWinnerName}</strong> won — do you agree?
          </span>
          <div className="dispute-actions">
            <button className="btn btn-success btn-sm" onClick={() => onConfirm(bet)}>Confirm</button>
            <button className="btn btn-danger  btn-sm" onClick={() => onDispute(bet)}>Dispute</button>
          </div>
        </div>
      )}

      {/* Disputed */}
      {bet.status === 'disputed' && (
        <div className="bet-action-panel disputed">
          Both parties disagree — reach out to each other to settle it.
        </div>
      )}

      {/* Resolved: show winner + D-o-N offer for loser */}
      {bet.status === 'won' && (
        <div className={`bet-action-panel ${iWon ? 'resolved' : 'resolved-loss'}`}>
          {iWon  && <span>🏆 You won this bet!</span>}
          {iLost && <span>{opponentName} won this bet</span>}
          {!iWon && !iLost && <span>Bet resolved</span>}
          {iLost && !bet.parent_bet_id && (
            <button className="btn btn-ghost btn-sm don-btn" onClick={() => onDoubleOrNothing(bet)}>
              🎲 Double or Nothing?
            </button>
          )}
        </div>
      )}

      {/* D-o-N: awaiting winner's response (loser proposed) */}
      {bet.status === 'don_pending' && isCreator && (
        <div className="bet-action-panel claiming">
          <span className="claiming-text">Waiting for <strong>{opponentName}</strong> to accept or decline your double or nothing offer</span>
        </div>
      )}

      {/* D-o-N: winner needs to respond */}
      {bet.status === 'don_pending' && !isCreator && (
        <div className="bet-action-panel dispute">
          <span className="dispute-text">
            <strong>{bet.creator?.display_name || bet.creator?.username}</strong> is challenging you to a double or nothing!
          </span>
          <div className="dispute-actions">
            <button className="btn btn-success btn-sm" onClick={() => onAcceptDon(bet)}>Accept</button>
            <button className="btn btn-danger  btn-sm" onClick={() => onDeclineDon(bet)}>Decline</button>
          </div>
        </div>
      )}

      {/* D-o-N declined */}
      {bet.status === 'don_declined' && (
        <div className="bet-action-panel">
          <span style={{ color: 'var(--muted)' }}>
            {isCreator ? `${opponentName} declined your double or nothing offer.` : 'You declined the double or nothing offer.'}
          </span>
        </div>
      )}
    </div>
  );
}

function ClaimModal({ bet, userId, isOpen, onClose, onSubmit }) {
  const [picked, setPicked] = useState(null);
  if (!bet) return null;

  const isCreator    = bet.creator_id === userId;
  const opponent     = isCreator ? bet.opponent : bet.creator;
  const opponentName = opponent?.display_name || opponent?.username || 'Opponent';

  const handleSubmit = () => {
    if (!picked) return;
    onSubmit(bet, picked);
    setPicked(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={() => { setPicked(null); onClose(); }} title="Claim Outcome" subtitle={`"${bet.market_title}"`}>
      <p className="claim-instruction">Who won this bet?</p>
      <div className="claim-options">
        <button className={`claim-option${picked === userId ? ' selected' : ''}`} onClick={() => setPicked(userId)}>I Won</button>
        <button className={`claim-option${picked === opponent?.id ? ' selected' : ''}`} onClick={() => setPicked(opponent?.id)}>{opponentName} Won</button>
      </div>
      <p className="claim-warning">
        Your opponent has 48 hours to dispute. If they don't respond, your claim is accepted automatically. Abusing this will get your account flagged.
      </p>
      <button className="btn btn-primary btn-full" onClick={handleSubmit} disabled={!picked}>Submit Claim</button>
    </Modal>
  );
}

function DoubleOrNothingModal({ bet, userId, isOpen, onClose, onSubmit }) {
  const [marketType, setMarketType] = useState('custom'); // 'custom' | 'kalshi'
  const [customQ, setCustomQ]       = useState('');
  const [selectedMarket, setSelectedMarket] = useState(null);
  const [side, setSide]             = useState('YES');

  if (!bet) return null;

  const isCreator    = bet.creator_id === userId;
  const opponent     = isCreator ? bet.opponent : bet.creator;
  const opponentName = opponent?.display_name || opponent?.username || 'Opponent';
  const stake        = Number(bet.stake);

  const handleSubmit = () => {
    const market = marketType === 'custom'
      ? { id: 'custom', title: customQ.trim(), yes: 50, price: '50¢', source: 'custom' }
      : { ...selectedMarket, source: 'kalshi' };

    if (!market.title) return;
    onSubmit(bet, market, side);
    setCustomQ('');
    setSelectedMarket(null);
    setSide('YES');
    onClose();
  };

  const isValid = marketType === 'custom' ? customQ.trim().length > 0 : !!selectedMarket;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => { setCustomQ(''); setSelectedMarket(null); onClose(); }}
      title="🎲 Double or Nothing"
      subtitle={`Lost $${stake} to ${opponentName} · New stake: $${stake} · Win back your loss or owe double`}
    >
      <div className="don-stakes-banner">
        <div className="don-stake-item">
          <span className="don-stake-label">If you win</span>
          <span className="don-stake-val green">Break even 🤝</span>
        </div>
        <div className="don-stake-divider" />
        <div className="don-stake-item">
          <span className="don-stake-label">If you lose</span>
          <span className="don-stake-val red">Owe ${stake * 2} total 😬</span>
        </div>
      </div>

      <div className="don-market-tabs">
        <button className={`don-tab${marketType === 'custom' ? ' active' : ''}`} onClick={() => setMarketType('custom')}>Custom Question</button>
        <button className={`don-tab${marketType === 'kalshi' ? ' active' : ''}`} onClick={() => setMarketType('kalshi')}>Kalshi Market</button>
      </div>

      {marketType === 'custom' ? (
        <div className="form-group">
          <label>Your Challenge</label>
          <input
            type="text"
            placeholder="e.g. Will the Lakers win on Friday?"
            value={customQ}
            onChange={e => setCustomQ(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && isValid && handleSubmit()}
          />
        </div>
      ) : (
        <div className="form-group">
          <label>Pick a Market</label>
          <div className="don-market-list">
            {MARKETS.map(m => (
              <button
                key={m.id}
                className={`don-market-option${selectedMarket?.id === m.id ? ' selected' : ''}`}
                onClick={() => setSelectedMarket(m)}
              >
                <span className="don-market-title">{m.title}</span>
                <span className="don-market-odds">{m.price}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="form-group">
        <label>Your Side</label>
        <div className="don-side-toggle">
          <button className={`don-side${side === 'YES' ? ' active-yes' : ''}`} onClick={() => setSide('YES')}>YES</button>
          <button className={`don-side${side === 'NO'  ? ' active-no'  : ''}`} onClick={() => setSide('NO')}>NO</button>
        </div>
      </div>

      <button className="btn btn-primary btn-full" onClick={handleSubmit} disabled={!isValid}>
        Send Double or Nothing Offer →
      </button>
    </Modal>
  );
}

export default function MyBets() {
  const { user }    = useAuth();
  const showToast   = useToast();
  const [bets, setBets]               = useState([]);
  const [loading, setLoading]         = useState(true);
  const [activeFilter, setActiveFilter] = useState('all');
  const [claimBet, setClaimBet]       = useState(null);
  const [donBet, setDonBet]           = useState(null);

  const loadBets = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('bets')
      .select('*, creator:profiles!creator_id(id,display_name,username), opponent:profiles!opponent_id(id,display_name,username)')
      .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
      .order('created_at', { ascending: false });
    setBets(data || []);
    setLoading(false);
  }, [user]);

  const autoResolve = useCallback(async (loadedBets) => {
    const expired = loadedBets.filter(b => {
      if (b.status !== 'claiming' || !b.claimed_at) return false;
      return (Date.now() - new Date(b.claimed_at)) / (1000 * 60 * 60) >= 48;
    });
    if (expired.length === 0) return;
    await Promise.all(expired.map(b =>
      supabase.from('bets').update({ status: 'won', winner_id: b.claimed_winner_id }).eq('id', b.id)
    ));
    loadBets();
  }, [loadBets]);

  useEffect(() => { loadBets(); }, [loadBets]);
  useEffect(() => { if (bets.length > 0) autoResolve(bets); }, [bets, autoResolve]);

  const handleClaim = async (bet, winnerId) => {
    const { error } = await supabase.from('bets').update({
      status: 'claiming', claimed_winner_id: winnerId, claimed_at: new Date().toISOString(),
    }).eq('id', bet.id);
    if (error) { showToast('Failed to submit claim', 'error'); return; }
    showToast('Claim submitted — opponent has 48hrs to dispute', 'success');
    loadBets();
  };

  const handleConfirm = async (bet) => {
    const { error } = await supabase.from('bets').update({ status: 'won', winner_id: bet.claimed_winner_id }).eq('id', bet.id);
    if (error) { showToast('Failed to confirm', 'error'); return; }
    showToast(bet.claimed_winner_id === user.id ? 'Confirmed — you won!' : 'Confirmed — opponent won.', 'success');
    loadBets();
  };

  const handleDispute = async (bet) => {
    await supabase.from('bets').update({ status: 'disputed' }).eq('id', bet.id);
    showToast('Dispute recorded — reach out to your opponent to settle it', 'warning');
    loadBets();
  };

  const handleDoubleOrNothing = async (originalBet, market, side) => {
    const isCreator   = originalBet.creator_id === user.id;
    const opponentId  = isCreator ? originalBet.opponent_id : originalBet.creator_id;

    const { error } = await supabase.from('bets').insert({
      creator_id:    user.id,
      opponent_id:   opponentId,
      market_id:     market.id !== 'custom' ? market.id : null,
      market_title:  market.title,
      market_yes:    market.yes ?? 50,
      market_price:  market.price ?? '50¢',
      creator_side:  side,
      stake:         Number(originalBet.stake),
      source:        market.source === 'kalshi' ? 'kalshi' : 'custom',
      payment_type:  originalBet.payment_type,
      status:        'don_pending',
      parent_bet_id: originalBet.id,
    });

    if (error) { showToast('Failed to send offer', 'error'); return; }
    showToast('Double or Nothing offer sent!', 'success');
    loadBets();
  };

  const handleAcceptDon = async (bet) => {
    await supabase.from('bets').update({ status: 'active' }).eq('id', bet.id);
    showToast('Double or Nothing accepted — bet is live!', 'success');
    loadBets();
  };

  const handleDeclineDon = async (bet) => {
    await supabase.from('bets').update({ status: 'don_declined' }).eq('id', bet.id);
    showToast('Double or Nothing declined', 'warning');
    loadBets();
  };

  const filtered = useMemo(() => {
    if (activeFilter === 'all') return bets;
    if (activeFilter === 'won') return bets.filter(b => b.status === 'won');
    if (activeFilter === 'active') return bets.filter(b => ['active', 'claiming', 'don_pending'].includes(b.status));
    return bets.filter(b => b.status === activeFilter);
  }, [bets, activeFilter]);

  const stats = useMemo(() => {
    const won    = bets.filter(b => b.status === 'won' && b.winner_id === user?.id).length;
    const lost   = bets.filter(b => b.status === 'won' && b.winner_id !== user?.id).length;
    const active = bets.filter(b => ['active', 'claiming', 'don_pending', 'pending'].includes(b.status)).length;
    const pnl    = bets.reduce((s, b) => {
      if (b.status !== 'won') return s;
      return s + (b.winner_id === user?.id ? Number(b.stake) : -Number(b.stake));
    }, 0);
    return { won, lost, active, pnl };
  }, [bets, user]);

  return (
    <div className="page-container">
      <h1>My Bets</h1>
      <p className="page-subtitle">All your active and completed bets</p>

      <div className="mybets-stats">
        <div className="mystat">
          <span className="mystat-val" style={{ color: 'var(--accent)' }}>{stats.active}</span>
          <span className="mystat-label">Active</span>
        </div>
        <div className="mystat-divider" />
        <div className="mystat">
          <span className="mystat-val" style={{ color: 'var(--green)' }}>{stats.won}</span>
          <span className="mystat-label">Won</span>
        </div>
        <div className="mystat-divider" />
        <div className="mystat">
          <span className="mystat-val" style={{ color: 'var(--red)' }}>{stats.lost}</span>
          <span className="mystat-label">Lost</span>
        </div>
        <div className="mystat-divider" />
        <div className="mystat">
          <span className="mystat-val" style={{ color: stats.pnl >= 0 ? 'var(--green)' : 'var(--red)' }}>
            {stats.pnl >= 0 ? '+' : ''}${stats.pnl}
          </span>
          <span className="mystat-label">Net P&amp;L</span>
        </div>
      </div>

      <div className="tag-row">
        {FILTERS.map(f => (
          <button
            key={f}
            className={`filter-tag${activeFilter === f ? ' active' : ''}`}
            onClick={() => setActiveFilter(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="bets-list">
        {loading ? (
          <div className="bets-empty">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="bets-empty">No bets in this category yet.</div>
        ) : (
          filtered.map(bet => (
            <BetRow
              key={bet.id}
              bet={bet}
              userId={user?.id}
              onClaim={setClaimBet}
              onConfirm={handleConfirm}
              onDispute={handleDispute}
              onDoubleOrNothing={setDonBet}
              onAcceptDon={handleAcceptDon}
              onDeclineDon={handleDeclineDon}
            />
          ))
        )}
      </div>

      <ClaimModal
        bet={claimBet}
        userId={user?.id}
        isOpen={!!claimBet}
        onClose={() => setClaimBet(null)}
        onSubmit={handleClaim}
      />

      <DoubleOrNothingModal
        bet={donBet}
        userId={user?.id}
        isOpen={!!donBet}
        onClose={() => setDonBet(null)}
        onSubmit={handleDoubleOrNothing}
      />
    </div>
  );
}
