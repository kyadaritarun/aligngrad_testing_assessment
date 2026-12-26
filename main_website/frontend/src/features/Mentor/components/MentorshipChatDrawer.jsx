import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import MentorshipChatSurface from './MentorshipChatSurface';

const DRAWER_BACKDROPS = {
  student: 'bg-[#0F172A]/40',
  mentor: 'bg-black/45'
};

function MentorshipChatDrawerPanel({ onClose, request, theme = 'mentor', ...rest }) {
  const backdrop = DRAWER_BACKDROPS[theme] || DRAWER_BACKDROPS.mentor;
  const peer = theme === 'mentor' ? request?.student : request?.mentor;
  const peerName = peer?.name || (theme === 'mentor' ? 'Student Mentee' : 'Mentor');

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Chat with ${peerName}`}>
      <div className={`fixed inset-0 backdrop-blur-[1px] ${backdrop}`} onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-lg h-full border-l shadow-2xl">
        <MentorshipChatSurface
          request={request}
          theme={theme}
          variant="drawer"
          onClose={onClose}
          {...rest}
        />
      </div>
    </div>,
    document.body
  );
}

export default function MentorshipChatDrawer({ open, request, ...rest }) {
  if (!open || !request) return null;
  return <MentorshipChatDrawerPanel key={request.id} request={request} {...rest} />;
}
