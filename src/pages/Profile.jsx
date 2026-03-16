import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import './Profile.css';

export default function Profile() {
  const { user, profile } = useAuth();
  const [bets, setBets]   = useState([]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('bets')
      .select('*')
      .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
      .then(({ data }) => setBets(data || []));
  }, [user]);

  const stats = useMemo(() => {
    const active  = bets.filter(b => b.status === 'active').length;
    const pending = bets.filter(b => b.status === 'pending').length;
    const won     = bets.filter(b => b.status === 'won' && b.winner_id === user?.id).length;
    const lost    = bets.filter(b => b.status === 'lost' || (b.status === 'won' && b.winner_id !== user?.id)).length;
    const total   = won + lost;
    const winRate = total > 0 ? Math.round((won / total) * 100) : 0;
    const netPnl  = bets.reduce((s, b) => {
      if (b.status === 'won')  return s + (b.winner_id === user?.id ? Number(b.stake) : -Number(b.stake));
      if (b.status === 'lost') return s - Number(b.stake);
      return s;
    }, 0);
    const wagered = bets.filter(b => b.status !== 'pending')
                        .reduce((s, b) => s + Number(b.stake), 0);
    return { active, pending, won, lost, winRate, netPnl, wagered };
  }, [bets, user]);

  if (!profile) return null;

  const name     = profile.display_name || profile.username;
  const initials = name.split(' ').slice(0, 2).map(p => p[0]?.toUpperCase()).join('');
  const joined   = new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="page-container">
      <div className="profile-header card">
        <div className="profile-avatar-lg">{initials}</div>
        <div className="profile-info">
          <h1 className="profile-name">{name}</h1>
          <span className="profile-username">@{profile.username}</span>
          <span className="profile-joined">Member since {joined}</span>
        </div>
        <div className="profile-balance-block">
          <span className="profile-balance-label">Balance</span>
          <span className="profile-balance">
            ${Number(profile.balance).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <div className="profile-stats grid-4">
        <div className="card profile-stat">
          <span className="profile-stat-val">{stats.active}</span>
          <span className="profile-stat-label">Active Bets</span>
        </div>
        <div className="card profile-stat">
          <span className="profile-stat-val">{stats.winRate}%</span>
          <span className="profile-stat-label">Win Rate</span>
        </div>
        <div className="card profile-stat">
          <span className={`profile-stat-val ${stats.netPnl >= 0 ? 'pos' : 'neg'}`}>
            {stats.netPnl >= 0 ? '+' : ''}${stats.netPnl}
          </span>
          <span className="profile-stat-label">Net P&amp;L</span>
        </div>
        <div className="card profile-stat">
          <span className="profile-stat-val">${stats.wagered}</span>
          <span className="profile-stat-label">Total Wagered</span>
        </div>
      </div>

      <div className="profile-section card">
        <h2 className="section-title">Account Details</h2>
        <div className="profile-field">
          <span className="profile-field-label">Display Name</span>
          <span className="profile-field-val">{name}</span>
        </div>
        <div className="profile-field">
          <span className="profile-field-label">Username</span>
          <span className="profile-field-val">@{profile.username}</span>
        </div>
        <div className="profile-field">
          <span className="profile-field-label">Email</span>
          <span className="profile-field-val">{user.email}</span>
        </div>
        <div className="profile-field">
          <span className="profile-field-label">Member Since</span>
          <span className="profile-field-val">{joined}</span>
        </div>
      </div>

      <div className="profile-section card">
        <h2 className="section-title">Bet Record</h2>
        <div className="profile-record">
          <div className="profile-record-item">
            <span className="profile-record-num green">{stats.won}</span>
            <span className="profile-record-label">Won</span>
          </div>
          <div className="profile-record-divider" />
          <div className="profile-record-item">
            <span className="profile-record-num red">{stats.lost}</span>
            <span className="profile-record-label">Lost</span>
          </div>
          <div className="profile-record-divider" />
          <div className="profile-record-item">
            <span className="profile-record-num">{stats.pending}</span>
            <span className="profile-record-label">Pending</span>
          </div>
          <div className="profile-record-divider" />
          <div className="profile-record-item">
            <span className="profile-record-num">{stats.active}</span>
            <span className="profile-record-label">Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}
