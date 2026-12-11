import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { XianxiaEnvironment } from '@/components/environment/XianxiaEnvironment';
import { MatchSetupModal } from '@/components/layout/MatchSetupModal';
import { NotificationsModal } from '@/components/layout/NotificationsModal';
import { OnlineMatchModal } from '@/components/layout/OnlineMatchModal';
import { SettingsModal } from '@/components/layout/SettingsModal';
import { LoadingScreen, NotificationToast } from '@/components/ui';
import { CollectionScreen } from '@/screens/CollectionScreen';
import { GameScreen } from '@/screens/GameScreen';
import { LeaderboardScreen } from '@/screens/LeaderboardScreen';
import { MainMenuScreen } from '@/screens/MainMenuScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { ReplayScreen } from '@/screens/ReplayScreen';
import { useAppStore } from '@/store/useAppStore';

export function App() {
  const screen = useAppStore((s) => s.screen);
  const settings = useAppStore((s) => s.settings);
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const [entering, setEntering] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setEntering(false), 620);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-reduced-motion',
      settings.reducedMotion ? 'true' : 'false'
    );
  }, [settings.reducedMotion]);

  return (
    <>
      {/* Separate Full-Screen Xianxia Realm Background & Atmospheric Layer */}
      <XianxiaEnvironment
        reducedMotion={settings.reducedMotion}
        parallaxEnabled={settings.parallaxEnabled}
        atmosphereIntensity={screen === 'game' ? 'low' : 'normal'}
      />

      {/* Initial Celestial Realm Curtain */}
      <AnimatePresence>
        {entering && (
          <LoadingScreen
            title="COVAY"
            subtitle="Entering the Celestial Weiqi Sanctuary…"
          />
        )}
      </AnimatePresence>

      {/* Active Screen */}
      {screen === 'menu' && <MainMenuScreen />}
      {screen === 'game' && <GameScreen />}
      {screen === 'replay' && <ReplayScreen />}
      {screen === 'profile' && <ProfileScreen />}
      {screen === 'leaderboard' && <LeaderboardScreen />}
      {screen === 'collection' && <CollectionScreen />}

      {/* Global Modals & Notifications */}
      <SettingsModal />
      <NotificationsModal />
      <OnlineMatchModal />
      <MatchSetupModal />
      <NotificationToast toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
