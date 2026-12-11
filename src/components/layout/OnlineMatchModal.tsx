import { Globe, Server, ShieldCheck, Swords, Users } from 'lucide-react';
import { GoldBadge, Modal, PrimaryButton, SecondaryButton } from '@/components/ui';
import { ONLINE_BACKEND_REQUIREMENTS, onlineService } from '@/services/onlineService';
import { useAppStore } from '@/store/useAppStore';

export function OnlineMatchModal() {
  const isOpen = useAppStore((s) => s.isOnlineModalOpen);
  const setOpen = useAppStore((s) => s.setOnlineModalOpen);
  const openMatchSetup = useAppStore((s) => s.openMatchSetup);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => setOpen(false)}
      title="Celestial Realm Online Arena"
      wide
      footer={
        <>
          <SecondaryButton
            icon={<Users size={16} />}
            onClick={() => {
              setOpen(false);
              openMatchSetup('local');
            }}
          >
            Play Local 2-Player
          </SecondaryButton>
          <PrimaryButton
            icon={<Swords size={16} />}
            onClick={() => {
              setOpen(false);
              openMatchSetup('ai');
            }}
          >
            Challenge AI Master
          </PrimaryButton>
        </>
      }
    >
      <div className="xx-online-modal">
        <div className="xx-online-status-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Globe size={20} color="#89bfff" />
            <strong>Connection Status</strong>
          </div>
          <GoldBadge tone="lavender">
            {onlineService.endpointUrl
              ? `Configured (${onlineService.endpointUrl})`
              : 'Client-Only Build · Backend Not Deployed'}
          </GoldBadge>
        </div>

        <p className="xx-online-note">
          CoVay does <strong>not</strong> simulate fake online opponents. Real online matchmaking
          and remote private rooms require connecting a deployed WebSocket &amp; REST game server
          using the typed client interface already prepared in{' '}
          <code>src/services/onlineService.ts</code>.
        </p>

        <div className="xx-online-arch-list">
          <h4 className="xx-settings-heading">
            <Server size={15} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />
            Required Server-Side Infrastructure
          </h4>
          {ONLINE_BACKEND_REQUIREMENTS.map((item) => (
            <div key={item.area} className="xx-online-arch-card">
              <div className="xx-online-arch-title">
                <ShieldCheck size={15} color="#64dab8" />
                <span>{item.area}</span>
              </div>
              <p className="xx-online-arch-desc">{item.requirement}</p>
              <code className="xx-online-endpoint">{item.endpointOrProtocol}</code>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
