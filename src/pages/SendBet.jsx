import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import './SendBet.css';

function Timeline() {
  const steps = [
    { num: '1', title: 'Pick a market', sub: 'Choose from live Kalshi markets or create a custom bet' },
    { num: '2', title: 'Send the challenge', sub: 'Your friend gets a notification to view and accept' },
    { num: '3', title: 'Both parties confirm', sub: 'Stakes are held in escrow — no one can back out' },
    { num: '✓', title: 'Market resolves → payout', sub: 'Winner receives the full pot automatically', isLast: true },
  ];
  return (
    <div className="timeline">
      {steps.map((step, i) => (
        <div key={i} className={`tl-item${step.isLast ? ' tl-last' : ''}`}>
          <div className={`tl-dot${step.isLast ? ' tl-dot-green' : ''}`}>{step.num}</div>
          <div className="tl-content">
            <div className="tl-title">{step.title}</div>
            <div className="tl-sub">{step.sub}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SendBet({ selectedMarket, onClearMarket, onGoToMarkets, prefilledRecipient }) {
  const showToast = useToast();
  const { user }  = useAuth();
  const [sendTo, setSendTo]   = useState(prefilledRecipient || '');
  const [stake, setStake]     = useState('');
  const [side, setSide]       = useState('YES');
  const [message, setMessage] = useState('');
  const [customQ, setCustomQ] = useState('');
  const [paymentType, setPaymentType] = useState('escrow');
  const [sending, setSending]         = useState(false);
  const [activeMarket, setActiveMarket] = useState(selectedMarket || null);

  if (selectedMarket && selectedMarket !== activeMarket) {
    setActiveMarket(selectedMarket);
  }

  const stakeNum = parseFloat(stake) || 0;

  const handleSend = async () => {
    if (!sendTo.trim())  { showToast('Enter a username', 'warning');    return; }
    if (!stake)          { showToast('Enter a stake amount', 'warning'); return; }
    if (!activeMarket)   { showToast('Pick a market first', 'warning'); return; }

    setSending(true);
    const username = sendTo.trim().replace(/^@/, '');

    // Look up opponent
    const { data: opponent, error: lookupErr } = await supabase
      .from('profiles')
      .select('id, username, display_name')
      .eq('username', username)
      .single();

    if (lookupErr || !opponent) {
      showToast(`User "@${username}" not found`, 'error');
      setSending(false);
      return;
    }
    if (opponent.id === user.id) {
      showToast("You can't bet against yourself", 'warning');
      setSending(false);
      return;
    }

    const { error } = await supabase.from('bets').insert({
      creator_id:   user.id,
      opponent_id:  opponent.id,
      market_id:    activeMarket.id || null,
      market_title: activeMarket.title,
      market_yes:   activeMarket.yes ?? 50,
      market_price: activeMarket.price ?? '50¢',
      creator_side: side,
      stake:        stakeNum,
      message:      message.trim() || null,
      source:       activeMarket.id === 'custom' ? 'custom' : 'kalshi',
      payment_type: paymentType,
    });

    if (error) { console.error('Send bet error:', error); showToast(error.message || 'Failed to send bet', 'error'); setSending(false); return; }

    showToast(`Bet sent to @${opponent.username}! Waiting for acceptance.`, 'success');
    setSendTo('');
    setStake('');
    setMessage('');
    setActiveMarket(null);
    onClearMarket && onClearMarket();
    setSending(false);
  };

  const handleCustomBet = () => {
    if (!customQ.trim()) { showToast('Enter a custom bet question', 'warning'); return; }
    setActiveMarket({ id: 'custom', title: customQ, yes: 50, price: '50¢', cat: 'custom', vol: 'Custom', closes: 'TBD' });
    showToast('Custom bet question set!', 'success');
    setCustomQ('');
  };

  return (
    <div className="page-container">
      <h1>Send a Bet</h1>
      <p className="page-subtitle">Challenge anyone · Both parties must accept before it's locked</p>

      <div className="send-grid">
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="section-title" style={{ marginBottom: 10 }}>Selected Market</div>
            {activeMarket ? (
              <div>
                <div className="selected-market-title">{activeMarket.title}</div>
                <div className="selected-market-meta">
                  <span className="badge badge-green">YES {activeMarket.yes}%</span>
                  <span className="badge badge-red">NO {100 - activeMarket.yes}%</span>
                  <span className="selected-market-price">{activeMarket.price}</span>
                  <button className="btn-clear" onClick={() => { setActiveMarket(null); onClearMarket && onClearMarket(); }}>
                    ✕ Clear
                  </button>
                </div>
              </div>
            ) : (
              <div className="no-market">
                No market selected.{' '}
                <span className="link-accent" onClick={onGoToMarkets}>Browse Kalshi →</span>
              </div>
            )}
          </div>

          <div className="card">
            <div className="section-title" style={{ marginBottom: 16 }}>Bet Details</div>

            <div className="form-group">
              <label>Send To</label>
              <input
                type="text"
                placeholder="@username"
                value={sendTo}
                onChange={e => setSendTo(e.target.value)}
              />
            </div>

            <div className="input-row">
              <div className="form-group">
                <label>Your Stake ($)</label>
                <input
                  type="number"
                  placeholder="50"
                  min="1"
                  value={stake}
                  onChange={e => setStake(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>You're Betting</label>
                <select value={side} onChange={e => setSide(e.target.value)}>
                  <option value="YES">YES</option>
                  <option value="NO">NO</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Payment Type</label>
              <div className="payment-toggle">
                <button
                  type="button"
                  className={`payment-option${paymentType === 'escrow' ? ' active' : ''}`}
                  onClick={() => setPaymentType('escrow')}
                >
                  <span className="payment-option-title">🔒 Escrow</span>
                  <span className="payment-option-desc">Both pay upfront · automatic payout</span>
                </button>
                <button
                  type="button"
                  className={`payment-option${paymentType === 'on_result' ? ' active' : ''}`}
                  onClick={() => setPaymentType('on_result')}
                >
                  <span className="payment-option-title">🤝 Pay on Result</span>
                  <span className="payment-option-desc">Loser pays winner after resolution</span>
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Custom Message (optional)</label>
              <textarea
                rows={2}
                placeholder="Put your money where your mouth is 😤"
                value={message}
                onChange={e => setMessage(e.target.value)}
              />
            </div>

            {stakeNum > 0 && (
              <div className="stake-summary">
                <div className="stake-row">
                  <span>Total pot</span>
                  <span className="stake-val">${(stakeNum * 2).toFixed(2)}</span>
                </div>
                <div className="stake-row">
                  <span>If you win</span>
                  <span className="stake-val-green">+${stakeNum.toFixed(2)}</span>
                </div>
              </div>
            )}

            <button className="btn btn-primary btn-full" onClick={handleSend} disabled={sending}>
              {sending ? 'Sending…' : 'Send Challenge →'}
            </button>
          </div>
        </div>

        <div>
          <div className="card">
            <div className="section-title" style={{ marginBottom: 14 }}>How it works</div>
            <Timeline />
            <div className="divider" />
            <div className="section-title" style={{ marginBottom: 14 }}>Custom Bet</div>
            <div className="form-group">
              <label>Bet Question</label>
              <input
                type="text"
                placeholder="Will the Lakers win tonight?"
                value={customQ}
                onChange={e => setCustomQ(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCustomBet()}
              />
            </div>
            <button className="btn btn-ghost btn-full" onClick={handleCustomBet}>
              Use Custom Question →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
