import { ScrollText } from 'lucide-react';
import { Modal, PrimaryButton } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

export function NotificationsModal() {
  const isOpen = useAppStore((s) => s.isNotificationsOpen);
  const setOpen = useAppStore((s) => s.setNotificationsOpen);
  const notifications = useAppStore((s) => s.notifications);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => setOpen(false)}
      title="Celestial Pavilion Notices"
      footer={<PrimaryButton onClick={() => setOpen(false)}>Close</PrimaryButton>}
    >
      <div className="xx-notice-list">
        {notifications.map((notice) => (
          <article key={notice.id} className="xx-notice-card">
            <div className="xx-notice-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ScrollText size={16} color="#e6c268" />
                <strong>{notice.title}</strong>
              </span>
              <span className="xx-notice-time">{notice.timestamp}</span>
            </div>
            <p className="xx-notice-body">{notice.body}</p>
          </article>
        ))}
      </div>
    </Modal>
  );
}
