import './Nav.css';

const TABS = [
  { id: 'home',    label: 'Dashboard' },
  { id: 'markets', label: 'Markets'   },
  { id: 'send',    label: 'Send Bet'  },
  { id: 'mybets',  label: 'My Bets'   },
  { id: 'friends', label: 'Friends'   },
];

function initials(profile) {
  if (!profile) return '?';
  const parts = (profile.display_name || profile.username || '').split(' ');
  return parts.slice(0, 2).map(p => p[0]?.toUpperCase()).join('') || '?';
}

export default function Nav({ activePage, onNavigate, onProfile, onSignOut, profile }) {
  const balance = profile?.balance ?? 0;

  return (
    <nav className="nav">
      <div className="nav-logo">Bet<span>Me</span></div>

      <div className="nav-tabs">
        {TABS.map(tab => (
          <button
            key={tab.id}
            className={`nav-tab${activePage === tab.id ? ' active' : ''}`}
            onClick={() => onNavigate(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="nav-right">
        <div className="balance-pill">
          Balance: <span>${balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
        </div>
        <div className="nav-avatar" onClick={onProfile} title="Profile">
          {initials(profile)}
        </div>
        <button className="nav-signout" onClick={onSignOut} title="Sign out">
          ⏻
        </button>
      </div>
    </nav>
  );
}
