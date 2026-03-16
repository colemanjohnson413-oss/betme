import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Nav from './components/Nav';
import { ToastProvider } from './components/Toast';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Markets from './pages/Markets';
import SendBet from './pages/SendBet';
import MyBets from './pages/MyBets';
import Profile from './pages/Profile';
import Friends from './pages/Friends';
import './index.css';

function AppContent() {
  const { user, profile, loading, signOut } = useAuth();
  const [activePage, setActivePage]               = useState('home');
  const [selectedMarket, setSelectedMarket]       = useState(null);
  const [prefilledRecipient, setPrefilledRecipient] = useState('');

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--muted)' }}>
        Loading…
      </div>
    );
  }

  if (!user) return <Auth />;

  const navigate = (page) => setActivePage(page);

  const handleSelectAndSend = (market) => {
    setSelectedMarket(market);
    setActivePage('send');
  };

  return (
    <>
      <Nav
        activePage={activePage}
        onNavigate={navigate}
        onProfile={() => navigate('profile')}
        profile={profile}
        onSignOut={signOut}
      />

      {activePage === 'home' && (
        <Dashboard onNavigate={navigate} />
      )}
      {activePage === 'markets' && (
        <Markets onSelectAndSend={handleSelectAndSend} />
      )}
      {activePage === 'send' && (
        <SendBet
          selectedMarket={selectedMarket}
          onClearMarket={() => setSelectedMarket(null)}
          onGoToMarkets={() => navigate('markets')}
          prefilledRecipient={prefilledRecipient}
        />
      )}
      {activePage === 'mybets' && (
        <MyBets />
      )}
      {activePage === 'profile' && (
        <Profile />
      )}
      {activePage === 'friends' && (
        <Friends onBetWithFriend={(friend) => {
          setSelectedMarket(null);
          setPrefilledRecipient(friend.username);
          setActivePage('send');
        }} />
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </AuthProvider>
  );
}
