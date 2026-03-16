import { useState, useEffect, useCallback } from 'react';
import { MARKETS } from '../data';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import './Dashboard.css';

function StatCard({ label, value, change, valueColor }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-val" style={{ color: valueColor }}>{value}</div>
      <div className="stat-change">{change}</div>
    </div>
  );
}

function IncomingBet({ bet, onAccept, onDecline, onViewMarket }) {
  const [dismissed, setDismissed] = useState(false);

  const handleDecline = () => {
    setDismissed(true);
    setTimeout(() => onDecline(bet.id), 300);
  };

  const senderName = bet.creator?.display_name || bet.creator?.username || 'Someone';
  const yourSide   = bet.creator_side === 'YES' ? 'NO' : 'YES';

  return (
    <div className={`incoming-card${dismissed ? ' dismissed' : ''}`}>
      <div className="incoming-pending-badge">PENDING</div>
      <div className="incoming-from">
        <div className="mini-avatar" style={{ background: 'linear-gradient(135deg,#6c63ff,#4ecdc4)' }}>
          {(senderName[0] || '?').toUpperCase()}
        </div>
        <span className="incoming-name">{senderName}</span>
        <span className="incoming-time">sent {new Date(bet.created_at).toLocaleDateString()}</span>
      </div>
      <div className="bet-terms">
        <strong>"{bet.market_title}"</strong>
        <br />{bet.source === 'kalshi' ? 'via Kalshi market' : 'Custom bet'}
        <br /><br />
        {senderName.split(' ')[0]} bets <strong>{bet.creator_side}</strong> · You would bet <strong>{yourSide}</strong>
        <br />Stake: <strong>${bet.stake}</strong> each · Winner takes <strong>${bet.stake * 2}</strong>
        <br />Payment: <strong>{bet.payment_type === 'on_result' ? '🤝 Pay on result' : '🔒 Escrow (upfront)'}</strong>
      </div>
      <div className="incoming-actions">
        <button className="btn btn-success" onClick={() => onAccept(bet)}>Accept Bet</button>
        <button className="btn btn-danger"  onClick={handleDecline}>Decline</button>
        <button className="btn btn-ghost"   onClick={onViewMarket}>View Market</button>
      </div>
    </div>
  );
}

function TrendingCard({ market, onNavigate }) {
  const badgeClass = market.yes >= 60 ? 'badge-green' : market.yes <= 35 ? 'badge-red' : 'badge-yellow';
  return (
    <div className="trending-card" onClick={() => onNavigate('markets')}>
      <div className="bet-tag">{market.cat.charAt(0).toUpperCase() + market.cat.slice(1)}</div>
      <div className="bet-title">{market.title}</div>
      <div className="bet-meta">
        <div className="bet-odds">{market.price}</div>
        <div>
          <div className={`badge ${badgeClass}`} style={{ marginBottom: 3 }}>YES {market.yes}%</div>
          <div className="bet-vol">{market.vol} vol</div>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard({ onNavigate }) {
  const showToast = useToast();
  const { user } = useAuth();
  const [incomingBets, setIncomingBets]       = useState([]);
  const [resolutionBets, setResolutionBets]   = useState([]);
  const [donOffers, setDonOffers]             = useState([]);
  const [allBets, setAllBets]                 = useState([]);
  const [loadingBets, setLoadingBets]         = useState(true);

  const loadData = useCallback(async () => {
    if (!user) return;

    const [{ data: incoming }, { data: resolutions }, { data: donOfferData }, { data: mine }] = await Promise.all([
      supabase
        .from('bets')
        .select('*, creator:profiles!creator_id(id, display_name, username)')
        .eq('opponent_id', user.id)
        .eq('status', 'pending'),
      supabase
        .from('bets')
        .select('*, creator:profiles!creator_id(id, display_name, username)')
        .eq('opponent_id', user.id)
        .eq('status', 'claiming'),
      supabase
        .from('bets')
        .select('*, creator:profiles!creator_id(id, display_name, username)')
        .eq('opponent_id', user.id)
        .eq('status', 'don_pending'),
      supabase
        .from('bets')
        .select('*')
        .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`),
    ]);

    setIncomingBets(incoming || []);
    setResolutionBets(resolutions || []);
    setDonOffers(donOfferData || []);
    setAllBets(mine || []);
    setLoadingBets(false);
  }, [user]);

  useEffect(() => {
    loadData();

    // Real-time: refresh when bets table changes for this user
    const channel = supabase
      .channel('dashboard-bets')
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'bets',
        filter: `opponent_id=eq.${user?.id}`,
      }, loadData)
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [loadData, user]);

  const handleAccept = async (bet) => {
    const { error } = await supabase
      .from('bets')
      .update({ status: 'active' })
      .eq('id', bet.id);

    if (error) { showToast('Failed to accept bet', 'error'); return; }
    setIncomingBets(prev => prev.filter(b => b.id !== bet.id));
    showToast('Bet accepted! Stakes locked in escrow.', 'success');
    loadData();
  };

  const handleDecline = async (id) => {
    await supabase.from('bets').update({ status: 'declined' }).eq('id', id);
    setIncomingBets(prev => prev.filter(b => b.id !== id));
  };

  const handleConfirmResolution = async (bet) => {
    await supabase.from('bets').update({ status: 'won', winner_id: bet.claimed_winner_id }).eq('id', bet.id);
    showToast(bet.claimed_winner_id === user?.id ? 'Confirmed — you won!' : 'Confirmed — opponent won.', 'success');
    setResolutionBets(prev => prev.filter(b => b.id !== bet.id));
    loadData();
  };

  const handleAcceptDon = async (bet) => {
    await supabase.from('bets').update({ status: 'active' }).eq('id', bet.id);
    showToast('Double or Nothing accepted — bet is live!', 'success');
    setDonOffers(prev => prev.filter(b => b.id !== bet.id));
    loadData();
  };

  const handleDeclineDon = async (bet) => {
    await supabase.from('bets').update({ status: 'don_declined' }).eq('id', bet.id);
    showToast('Double or Nothing declined', 'warning');
    setDonOffers(prev => prev.filter(b => b.id !== bet.id));
  };

  const handleDisputeResolution = async (bet) => {
    await supabase.from('bets').update({ status: 'disputed' }).eq('id', bet.id);
    showToast('Dispute recorded — reach out to your opponent to settle it', 'warning');
    setResolutionBets(prev => prev.filter(b => b.id !== bet.id));
  };

  // Compute stats from real bets
  const stats = (() => {
    const active   = allBets.filter(b => b.status === 'active' || b.status === 'pending').length;
    const won      = allBets.filter(b => b.status === 'won' && b.winner_id === user?.id).length;
    const lost     = allBets.filter(b => b.status === 'lost' || (b.status === 'won' && b.winner_id !== user?.id)).length;
    const total    = won + lost;
    const winRate  = total > 0 ? Math.round((won / total) * 100) : 0;
    const wagered  = allBets.filter(b => b.status !== 'pending')
                            .reduce((s, b) => s + Number(b.stake), 0);
    const pnl      = allBets.reduce((s, b) => {
      if (b.status === 'won')  return s + (b.winner_id === user?.id ? Number(b.stake) : -Number(b.stake));
      if (b.status === 'lost') return s - Number(b.stake);
      return s;
    }, 0);
    return { active, winRate, wagered, pnl };
  })();

  return (
    <div className="page-container">
      <h1>Your Dashboard</h1>
      <p className="page-subtitle">Track bets, check odds, challenge anyone.</p>

      <div className="grid-4" style={{ marginBottom: 28 }}>
        <StatCard label="Active Bets"    value={stats.active}   change="in progress or awaiting" valueColor="var(--accent)" />
        <StatCard label="Total Wagered"  value={`$${stats.wagered.toFixed(0)}`} change="across all bets" />
        <StatCard label="Win Rate"       value={`${stats.winRate}%`} change="resolved bets" valueColor="var(--green)" />
        <StatCard
          label="Net P&L"
          value={`${stats.pnl >= 0 ? '+' : ''}$${stats.pnl.toFixed(0)}`}
          change="all time"
          valueColor={stats.pnl >= 0 ? 'var(--green)' : 'var(--red)'}
        />
      </div>

      <div className="section-title">⚡ Incoming Challenges</div>

      {loadingBets ? (
        <div className="empty-state">Loading…</div>
      ) : incomingBets.length === 0 ? (
        <div className="empty-state">No pending challenges right now.</div>
      ) : (
        incomingBets.map(bet => (
          <IncomingBet
            key={bet.id}
            bet={bet}
            onAccept={handleAccept}
            onDecline={handleDecline}
            onViewMarket={() => onNavigate('markets')}
          />
        ))
      )}

      {donOffers.length > 0 && (
        <>
          <div className="divider" />
          <div className="section-title">🎲 Double or Nothing Offers</div>
          {donOffers.map(bet => {
            const creatorName = bet.creator?.display_name || bet.creator?.username || 'Opponent';
            return (
              <div key={bet.id} className="incoming-card">
                <div className="incoming-pending-badge">2x OFFER</div>
                <div className="incoming-from">
                  <div className="mini-avatar" style={{ background: 'linear-gradient(135deg,#f7971e,#ffd200)' }}>
                    {creatorName[0]?.toUpperCase()}
                  </div>
                  <span className="incoming-name">{creatorName}</span>
                  <span className="incoming-time">is challenging you</span>
                </div>
                <div className="bet-terms">
                  <strong>"{bet.market_title}"</strong>
                  <br />{bet.source === 'kalshi' ? 'via Kalshi market' : 'Custom bet'}
                  <br /><br />
                  They bet <strong>{bet.creator_side}</strong> · You would bet <strong>{bet.creator_side === 'YES' ? 'NO' : 'YES'}</strong>
                  <br />Stake: <strong>${bet.stake}</strong> each · Winner takes <strong>${bet.stake * 2}</strong>
                </div>
                <div className="incoming-actions">
                  <button className="btn btn-success" onClick={() => handleAcceptDon(bet)}>Accept</button>
                  <button className="btn btn-danger"  onClick={() => handleDeclineDon(bet)}>Decline</button>
                </div>
              </div>
            );
          })}
        </>
      )}

      {resolutionBets.length > 0 && (
        <>
          <div className="divider" />
          <div className="section-title">⚖️ Resolutions Needed</div>
          {resolutionBets.map(bet => {
            const creatorName = bet.creator?.display_name || bet.creator?.username || 'Opponent';
            const youWon      = bet.claimed_winner_id === user?.id;
            return (
              <div key={bet.id} className="incoming-card">
                <div className="incoming-pending-badge">CONFIRM?</div>
                <div className="incoming-from">
                  <div className="mini-avatar" style={{ background: 'linear-gradient(135deg,#e85d3a,#f0c040)' }}>
                    {creatorName[0]?.toUpperCase()}
                  </div>
                  <span className="incoming-name">{creatorName}</span>
                  <span className="incoming-time">claims the outcome</span>
                </div>
                <div className="bet-terms">
                  <strong>"{bet.market_title}"</strong>
                  <br /><br />
                  {creatorName} says <strong>{youWon ? 'you won' : 'they won'}</strong> this bet.
                  <br />Stake: <strong>${bet.stake}</strong> each
                </div>
                <div className="incoming-actions">
                  <button className="btn btn-success" onClick={() => handleConfirmResolution(bet)}>Confirm</button>
                  <button className="btn btn-danger"  onClick={() => handleDisputeResolution(bet)}>Dispute</button>
                </div>
              </div>
            );
          })}
        </>
      )}

      <div className="divider" />
      <div className="section-title">Trending Markets</div>

      <div className="grid-2">
        {MARKETS.slice(0, 4).map(m => (
          <TrendingCard key={m.id} market={m} onNavigate={onNavigate} />
        ))}
      </div>
    </div>
  );
}
