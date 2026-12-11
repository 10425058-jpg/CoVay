import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
    const timer = window.setTimeout(() => setEntering(false), 540);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-reduced-motion',
      settings.reducedMotion ? 'true' : 'false'
    );
  }, [settings.reducedMotion]);

  const envScene = screen === 'menu' ? 'menu' : screen === 'game' ? 'game' : 'subscreen';

  return (
    <>
      {/* Layered Xianxia Immortal Realm Background & Atmospheric Environment */}
      <XianxiaEnvironment
        reducedMotion={settings.reducedMotion}
        parallaxEnabled={settings.parallaxEnabled}
        atmosphereIntensity={screen === 'game' ? 'low' : 'normal'}
        scene={envScene}
      />

      {/* Initial Celestial Seal Curtain */}
      <AnimatePresence>
        {entering && (
          <LoadingScreen
            title="COVAY"
            subtitle="Entering the Immortal Go Realm…"
          />
        )}
      </AnimatePresence>

      {/* Active Screen with Subtle Lightweight Transition */}
      <AnimatePresence mode="wait">
        <motion.div
          key={screen}
          initial={settings.reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={settings.reducedMotion ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: settings.reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {screen === 'menu' && <MainMenuScreen />}
          {screen === 'game' && <GameScreen />}
          {screen === 'replay' && <ReplayScreen />}
          {screen === 'profile' && <ProfileScreen />}
          {screen === 'leaderboard' && <LeaderboardScreen />}
          {screen === 'collection' && <CollectionScreen />}
        </motion.div>
      </AnimatePresence>

      {/* Global Overlays & Notifications */}
      <SettingsModal />
      <NotificationsModal />
      <OnlineMatchModal />
      <MatchSetupModal />
      <NotificationToast toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
