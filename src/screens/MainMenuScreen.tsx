import { motion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  Compass,
  Crown,
  Gem,
  Globe,
  ScrollText,
  Settings,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { GoldBadge, IconButton, PlayerAvatar } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import './screens.css';

export function MainMenuScreen() {
  const profile = useAppStore((s) => s.profile);
  const notifications = useAppStore((s) => s.notifications);
  const setScreen = useAppStore((s) => s.setScreen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen);
  const setOnlineModalOpen = useAppStore((s) => s.setOnlineModalOpen);
  const openMatchSetup = useAppStore((s) => s.openMatchSetup);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="xx-app-shell">
      {/* Top Cultivation HUD */}
      <header className="xx-menu-topbar">
        <button
          type="button"
          className="xx-profile-pill"
          onClick={() => setScreen('profile')}
          aria-label="Open player profile"
        >
          <PlayerAvatar
            name={profile.nickname}
            emblem={profile.emblem}
            size="sm"
            active
            accent="gold"
          />
          <div className="xx-profile-pill-meta">
            <span className="xx-profile-pill-name">{profile.nickname}</span>
            <span className="xx-profile-pill-rank">
              Lv.{profile.level} · {profile.cultivationRank}
            </span>
          </div>
        </button>

        <div className="xx-topbar-right">
          <div className="xx-currency-pill" title="Spirit Stones (earned from matches)">
            <Sparkles size={15} color="#faeaad" />
            <span>{profile.spiritStones.toLocaleString()}</span>
          </div>
          <div className="xx-currency-pill" title="Jade Essence">
            <Gem size={15} color="#64dab8" />
            <span>{profile.jadeEssence.toLocaleString()}</span>
          </div>
          <IconButton
            icon={<Bell size={18} />}
            label="Notifications"
            showBadge={unreadCount > 0}
            onClick={() => setNotificationsOpen(true)}
          />
          <IconButton
            icon={<Settings size={18} />}
            label="Settings"
            onClick={() => setSettingsOpen(true)}
          />
        </div>
      </header>

      {/* Main Center Stage */}
      <main className="xx-menu-stage">
        <motion.div
          className="xx-menu-hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="xx-menu-crest">
            <Crown size={14} />
            <span>Celestial Weiqi Sanctuary</span>
          </div>
          <h1 className="xx-menu-title">COVAY</h1>
          <p className="xx-menu-subtitle">
            Ascend the Immortal Dao through the ancient art of Black &amp; White stones
          </p>
        </motion.div>

        <motion.section
          className="xx-mode-grid"
          aria-label="Game Modes"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* 1. Play Against AI (Featured primary entry) */}
          <button
            type="button"
            className="xx-mode-card xx-mode-card--featured"
            onClick={() => openMatchSetup('ai')}
          >
            <div className="xx-mode-icon">
              <Swords size={26} />
            </div>
            <div className="xx-mode-text">
              <div className="xx-mode-title-row">
                <span className="xx-mode-title">Play Against AI</span>
                <GoldBadge tone="gold">5 Cultivation Tiers</GoldBadge>
              </div>
              <p className="xx-mode-desc">
                Duel heuristic Go spirit masters from Beginner to Expert on 9×9, 13×13, or 19×19
                sacred boards.
              </p>
            </div>
          </button>

          {/* 2. Online Match */}
          <button
            type="button"
            className="xx-mode-card"
            onClick={() => setOnlineModalOpen(true)}
          >
            <div className="xx-mode-icon">
              <Globe size={24} />
            </div>
            <div className="xx-mode-text">
              <div className="xx-mode-title-row">
                <span className="xx-mode-title">Online Match</span>
                <GoldBadge tone="lavender">Architecture</GoldBadge>
              </div>
              <p className="xx-mode-desc">
                Inspect real-time WebSocket arena readiness, matchmaking contract &amp; server setup.
              </p>
            </div>
          </button>

          {/* 3. Play with Friend (Local 2-Player) */}
          <button
            type="button"
            className="xx-mode-card xx-mode-card--jade"
            onClick={() => openMatchSetup('local')}
          >
            <div className="xx-mode-icon">
              <Users size={24} />
            </div>
            <div className="xx-mode-text">
              <div className="xx-mode-title-row">
                <span className="xx-mode-title">Play with Friend</span>
                <GoldBadge tone="jade">Local 2P</GoldBadge>
              </div>
              <p className="xx-mode-desc">
                Pass-and-play full Go rules on one device with Chinese or Japanese scoring &amp; komi.
              </p>
            </div>
          </button>

          {/* 4. Practice Mode */}
          <button
            type="button"
            className="xx-mode-card xx-mode-card--jade"
            onClick={() => openMatchSetup('practice')}
          >
            <div className="xx-mode-icon">
              <Compass size={24} />
            </div>
            <div className="xx-mode-text">
              <div className="xx-mode-title-row">
                <span className="xx-mode-title">Practice Mode</span>
                <GoldBadge tone="celestial">Free Study</GoldBadge>
              </div>
              <p className="xx-mode-desc">
                Place or remove stones freely, inspect group liberties, and explore capture tactics.
              </p>
            </div>
          </button>

          {/* 5. Replay Records */}
          <button
            type="button"
            className="xx-mode-card"
            onClick={() => setScreen('replay')}
          >
            <div className="xx-mode-icon">
              <ScrollText size={24} />
            </div>
            <div className="xx-mode-text">
              <div className="xx-mode-title-row">
                <span className="xx-mode-title">Replay Records</span>
                <GoldBadge tone="gold">Scroll Archive</GoldBadge>
              </div>
              <p className="xx-mode-desc">
                Step through your saved matches and curated classical Go study records move by move.
              </p>
            </div>
          </button>
        </motion.section>
      </main>

      {/* Bottom Navigation */}
      <nav className="xx-bottom-nav" aria-label="Primary Navigation">
        <button
          type="button"
          className="xx-nav-item"
          onClick={() => setScreen('profile')}
        >
          <User size={16} />
          <span>Profile</span>
        </button>
        <button
          type="button"
          className="xx-nav-item"
          onClick={() => setScreen('leaderboard')}
        >
          <Trophy size={16} />
          <span>Leaderboard</span>
        </button>
        <button
          type="button"
          className="xx-nav-item"
          onClick={() => setScreen('collection')}
        >
          <BookOpen size={16} />
          <span>Collection</span>
        </button>
        <button
          type="button"
          className="xx-nav-item"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings size={16} />
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
}
