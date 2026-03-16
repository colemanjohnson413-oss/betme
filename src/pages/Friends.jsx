import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import './Friends.css';

const GRADIENTS = [
  'linear-gradient(135deg,#6c63ff,#4ecdc4)',
  'linear-gradient(135deg,#f7971e,#ffd200)',
  'linear-gradient(135deg,#e85d3a,#f0c040)',
  'linear-gradient(135deg,#2dd4a0,#0ea5e9)',
  'linear-gradient(135deg,#a855f7,#ec4899)',
];
const avatarGradient = (id) => GRADIENTS[(id?.charCodeAt(0) ?? 0) % GRADIENTS.length];

function FriendCard({ friend, onBet }) {
  const total   = (friend.won ?? 0) + (friend.lost ?? 0);
  const winRate = total > 0 ? Math.round((friend.won / total) * 100) : 0;
  const name    = friend.display_name || friend.username;

  return (
    <div className="friend-card card">
      <div className="friend-avatar" style={{ background: avatarGradient(friend.id) }}>
        {name.slice(0, 2).toUpperCase()}
      </div>
      <div className="friend-info">
        <div className="friend-name">{name}</div>
        <div className="friend-username">@{friend.username}</div>
        <div className="friend-stats">
          <span className="friend-stat green">{friend.won ?? 0}W</span>
          <span className="friend-stat-sep">/</span>
          <span className="friend-stat red">{friend.lost ?? 0}L</span>
          <span className="friend-stat-dot" />
          <span className="friend-stat">{winRate}% win rate</span>
        </div>
      </div>
      <button className="btn btn-primary btn-sm" onClick={() => onBet(friend)}>Bet →</button>
    </div>
  );
}

function RequestCard({ request, onAccept, onDecline }) {
  const name = request.requester?.display_name || request.requester?.username || 'Someone';
  return (
    <div className="friend-card card">
      <div className="friend-avatar" style={{ background: avatarGradient(request.requester?.id) }}>
        {name.slice(0, 2).toUpperCase()}
      </div>
      <div className="friend-info">
        <div className="friend-name">{name}</div>
        <div className="friend-username">@{request.requester?.username}</div>
        <div className="friend-request-label">Wants to be friends</div>
      </div>
      <div className="friend-request-actions">
        <button className="btn btn-success btn-sm" onClick={() => onAccept(request)}>Accept</button>
        <button className="btn btn-ghost  btn-sm" onClick={() => onDecline(request)}>Decline</button>
      </div>
    </div>
  );
}

export default function Friends({ onBetWithFriend }) {
  const showToast = useToast();
  const { user } = useAuth();
  const [friends, setFriends]   = useState([]);
  const [requests, setRequests] = useState([]);
  const [search, setSearch]     = useState('');
  const [addInput, setAddInput] = useState('');
  const [loading, setLoading]   = useState(true);

  const loadFriends = useCallback(async () => {
    if (!user) return;

    // Friendships where I sent the request (accepted)
    const { data: sent } = await supabase
      .from('friends')
      .select('*, addressee:profiles!addressee_id(*)')
      .eq('requester_id', user.id)
      .eq('status', 'accepted');

    // Friendships where I received the request (accepted)
    const { data: received } = await supabase
      .from('friends')
      .select('*, requester:profiles!requester_id(*)')
      .eq('addressee_id', user.id)
      .eq('status', 'accepted');

    // Pending requests sent to me
    const { data: pending } = await supabase
      .from('friends')
      .select('*, requester:profiles!requester_id(*)')
      .eq('addressee_id', user.id)
      .eq('status', 'pending');

    const friendList = [
      ...(sent     || []).map(r => r.addressee),
      ...(received || []).map(r => r.requester),
    ].filter(Boolean);

    setFriends(friendList);
    setRequests(pending || []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadFriends();

    const channel = supabase
      .channel('friends-changes')
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'friends',
        filter: `addressee_id=eq.${user?.id}`,
      }, loadFriends)
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [loadFriends, user]);

  const handleAdd = async (e) => {
    e.preventDefault();
    const input = addInput.trim().replace(/^@/, '');
    if (!input) return;

    // Look up the profile by username
    const { data: target, error } = await supabase
      .from('profiles')
      .select('id, username, display_name')
      .eq('username', input)
      .single();

    if (error || !target) { showToast(`User "@${input}" not found`, 'error'); return; }
    if (target.id === user.id) { showToast("You can't add yourself", 'warning'); return; }

    const { error: insertErr } = await supabase
      .from('friends')
      .insert({ requester_id: user.id, addressee_id: target.id });

    if (insertErr) {
      showToast('Request already sent or you are already friends', 'warning');
    } else {
      showToast(`Friend request sent to @${target.username}!`, 'success');
    }
    setAddInput('');
  };

  const handleAccept = async (req) => {
    await supabase.from('friends').update({ status: 'accepted' }).eq('id', req.id);
    showToast(`${req.requester?.display_name || req.requester?.username} added!`, 'success');
    loadFriends();
  };

  const handleDecline = async (req) => {
    await supabase.from('friends').delete().eq('id', req.id);
    showToast('Request declined', 'warning');
    loadFriends();
  };

  const filtered = friends.filter(f =>
    (f.display_name || '').toLowerCase().includes(search.toLowerCase()) ||
    (f.username     || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="page-container">
      <h1>Friends</h1>
      <p className="page-subtitle">Challenge friends and track rivalries</p>

      <form className="add-friend-form card" onSubmit={handleAdd}>
        <div className="add-friend-label">Add a Friend</div>
        <div className="add-friend-row">
          <input
            className="add-friend-input"
            type="text"
            placeholder="Enter username (e.g. jordans)…"
            value={addInput}
            onChange={e => setAddInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">Send Request</button>
        </div>
      </form>

      {requests.length > 0 && (
        <section className="friends-section">
          <h2 className="section-title">
            Pending Requests
            <span className="friends-count-badge">{requests.length}</span>
          </h2>
          <div className="friends-list">
            {requests.map(r => (
              <RequestCard key={r.id} request={r} onAccept={handleAccept} onDecline={handleDecline} />
            ))}
          </div>
        </section>
      )}

      <section className="friends-section">
        <div className="friends-section-header">
          <h2 className="section-title">
            Your Friends
            <span className="friends-count-badge">{friends.length}</span>
          </h2>
          <input
            className="friends-search"
            type="text"
            placeholder="Search friends…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="friends-list">
          {loading ? (
            <div className="friends-empty">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="friends-empty">
              {search ? `No friends matching "${search}"` : 'No friends yet — add some above!'}
            </div>
          ) : (
            filtered.map(f => (
              <FriendCard key={f.id} friend={f} onBet={onBetWithFriend} />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
