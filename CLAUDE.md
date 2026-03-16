# BetMe — Claude Code Context

## What is BetMe?
BetMe is a 1v1 social betting web app. Users can challenge friends to bets on real-world prediction markets (sourced from Kalshi) or create fully custom bets. Both parties must explicitly accept a bet before it is locked in. Stakes are held in escrow and the winner is paid out automatically when the market resolves.

---

## Tech Stack
- **Framework:** React 18 (Create React App)
- **Styling:** Plain CSS with CSS custom properties (no Tailwind, no CSS-in-JS)
- **State:** React `useState` / `useMemo` / Context API (no Redux)
- **Fonts:** Syne (display) + DM Mono (numbers/prices) via Google Fonts
- **Data:** Mock data in `src/data/index.js` — ready to swap for real API calls
- **No backend yet** — all state is local/in-memory

---

## Project Structure
```
betme/
├── public/
│   └── index.html              # HTML shell, loads Google Fonts
├── src/
│   ├── index.js                # React entry point
│   ├── index.css               # Global design tokens, reusable utility classes
│   ├── App.jsx                 # Root component — page routing + shared state
│   ├── data/
│   │   └── index.js            # Mock markets (MARKETS), incoming bets (INCOMING_BETS), my bets (MY_BETS)
│   ├── components/
│   │   ├── Nav.jsx / Nav.css           # Sticky top nav with tab-based routing
│   │   ├── MarketCard.jsx / .css       # Reusable Kalshi market card with odds bar
│   │   ├── Modal.jsx / .css            # Accessible modal (Esc to close, backdrop click to close)
│   │   └── Toast.jsx / Toast.css       # Global toast notifications via React Context
│   └── pages/
│       ├── Dashboard.jsx / .css        # Home page
│       ├── Markets.jsx / .css          # Kalshi markets browser
│       ├── SendBet.jsx / .css          # Send a bet to a friend
│       └── MyBets.jsx / .css           # Bet history and P&L
└── package.json
```

---

## Pages & Features

### Dashboard (`/home`)
- **Stat cards:** Active Bets, Total Wagered, Win Rate, Net P&L
- **Incoming Challenges:** Cards showing bets sent to the current user by friends
  - Each card shows: sender name/avatar, market title, who bets YES vs NO, stake amount, total pot
  - Actions: **Accept** (locks both parties in, moves to escrow), **Decline** (dismisses with animation), **View Market** (navigates to Markets page)
- **Trending Markets:** Grid of 4 popular Kalshi markets as quick-access cards
  - Click any trending card to navigate to the Markets page

### Markets (`/markets`)
- **Filter tabs:** All, Crypto, Politics, Economics, Tech, Sports
- **Search bar:** Live text search filtering market titles
- **Market cards:** Each shows title, current YES/NO odds bar, price in cents (e.g. 71¢ = 71% probability), volume, closing date
- **Actions per card:**
  - **Bet with Friend →** — selects the market and navigates directly to Send Bet page with market pre-filled
  - **Details** — opens a modal with expanded odds view and a CTA to challenge a friend
- **Detail Modal:** Shows full odds bar, volume, closing date, and "Challenge a Friend" CTA

### Send Bet (`/send`)
- **Selected Market panel:** Shows the currently selected Kalshi market (carried from Markets page via App state). User can clear it or browse to pick one.
- **Bet Details form:**
  - **Send To:** username or email of the person to challenge
  - **Your Stake:** dollar amount (counterparty matches the same amount)
  - **You're Betting:** YES or NO dropdown
  - **Custom Message:** optional trash talk / context
  - **Live summary:** Total pot and "if you win" payout updates as stake is typed
  - **Send Challenge button:** Validates all fields, fires toast confirmation
- **How it works timeline:** 4-step visual explanation of the bet flow (Pick → Send → Both Confirm → Payout)
- **Custom Bet panel:** User can type any free-form question (e.g. "Will the Lakers win tonight?") to create a bet not tied to a Kalshi market. Sets odds to 50/50 by default.

### My Bets (`/mybets`)
- **Summary stats bar:** Active, Won, Lost counts + Net P&L — all computed from bet data
- **Filter tabs:** All, Active, Pending, Won, Lost
- **Bet rows:** Each shows title, opponent name, your side (YES/NO), source (Kalshi or Custom), status badge, and amount (green for wins/active, red for losses)
- **Status types:** `active` (in progress), `pending` (awaiting opponent acceptance), `won`, `lost`

---

## Routing
Routing is handled manually in `App.jsx` via a `activePage` state string — no React Router installed yet. To add React Router, replace the conditional rendering in `App.jsx` with `<Routes>` / `<Route>` components.

```jsx
// Current routing pattern in App.jsx
const [activePage, setActivePage] = useState('home');
// Pages: 'home' | 'markets' | 'send' | 'mybets'
```

---

## Shared State (App.jsx)
| State | Type | Purpose |
|---|---|---|
| `activePage` | string | Which page is currently rendered |
| `selectedMarket` | object \| null | Market carried from Markets → SendBet |

Key prop flows:
- `Markets` → `onSelectAndSend(market)` → sets `selectedMarket` + navigates to `send`
- `SendBet` receives `selectedMarket` as prop, can clear it via `onClearMarket`
- `Dashboard` receives `onNavigate` to trigger page changes

---

## Toast System
Global notifications are provided via `ToastContext` in `src/components/Toast.jsx`.

```jsx
import { useToast } from '../components/Toast';
const showToast = useToast();
showToast('Message here', 'success'); // types: 'success' | 'warning' | 'error'
```

Toasts auto-dismiss after 3 seconds. Multiple toasts stack vertically.

---

## Design System
All design tokens live in `src/index.css` as CSS custom properties:

```css
--bg: #0a0a0f          /* page background */
--surface: #13131a     /* card background */
--surface2: #1c1c26    /* input / inner panel background */
--border: #2a2a3a      /* default border */
--accent: #f0c040      /* primary yellow — prices, CTAs, highlights */
--accent2: #e85d3a     /* orange — gradient partner to accent */
--text: #f0eee8        /* primary text */
--muted: #7a7a8a       /* secondary/placeholder text */
--green: #2dd4a0       /* wins, YES, positive */
--red: #e85d3a         /* losses, NO, negative */
--font: 'Syne'         /* display font */
--mono: 'DM Mono'      /* prices, amounts, numbers */
```

Reusable utility classes in `index.css`: `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-success`, `.btn-danger`, `.btn-full`, `.btn-sm`, `.card`, `.badge`, `.badge-green`, `.badge-red`, `.badge-yellow`, `.form-group`, `.filter-tag`, `.grid-2`, `.grid-3`, `.grid-4`, `.input-row`, `.divider`, `.section-title`, `.page-container`, `.page-subtitle`

---

## Data Shape

### Market object
```js
{
  id: 'KXBTC-90K-MAR',      // string — will map to Kalshi market ticker
  cat: 'crypto',              // 'crypto' | 'politics' | 'economics' | 'tech' | 'sports'
  title: 'Will Bitcoin...',   // display question
  yes: 71,                    // integer 0-100, current YES probability %
  vol: '$5.8M',               // formatted volume string
  price: '71¢',               // formatted price string
  closes: 'Mar 31',           // formatted closing date
}
```

### Bet object (MY_BETS)
```js
{
  id: 'mybet-001',
  title: 'Bitcoin above $90K...',
  opponent: 'Mike R.',
  side: 'YES',                // 'YES' | 'NO'
  source: 'Kalshi market',    // 'Kalshi market' | 'Custom bet'
  status: 'active',           // 'active' | 'pending' | 'won' | 'lost'
  amount: 100,                // positive = win/active stake, negative = loss
}
```

### Incoming bet object (INCOMING_BETS)
```js
{
  id: 'bet-001',
  from: {
    initials: 'MR',
    name: 'Mike R.',
    gradient: 'linear-gradient(135deg,#6c63ff,#4ecdc4)',
  },
  sentAgo: '2 hours ago',
  market: { /* Market object */ },
  senderSide: 'YES',
  yourSide: 'NO',
  stake: 50,
}
```

---

## What's Not Built Yet (Next Steps)
- **Authentication** — user login/signup (suggested: Supabase Auth or Clerk)
- **Backend / Database** — persist bets, users, balances (suggested: Supabase or PlanetScale)
- **Real Kalshi API** — replace mock data in `src/data/index.js` with live calls to `https://trading-api.kalshi.com/trade-api/v2`
- **Escrow / Payments** — hold stakes when both parties accept (suggested: Stripe or smart contract)
- **Notifications** — alert users when they receive a bet challenge (email, push, or in-app)
- **React Router** — replace manual `activePage` state with `react-router-dom` for proper URL routing
- **User profiles** — avatar, username, bet history, win rate per user
- **Bet expiry** — pending bets should expire if not accepted within X hours
- **Real-time odds updates** — WebSocket connection to Kalshi for live price changes
