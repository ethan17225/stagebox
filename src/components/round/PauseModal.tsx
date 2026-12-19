import { Home, Play, Settings2, Trophy } from 'lucide-react';
import { ModalSheet, TactileButton } from '@/components/ui';

export interface PauseModalProps {
  open: boolean;
  onResume: () => void;
  onEditRules: () => void;
  onFinishEarly: () => void;
  onQuitToHub: () => void;
}

export function PauseModal({
  open,
  onResume,
  onEditRules,
  onFinishEarly,
  onQuitToHub,
}: PauseModalProps) {
  return (
    <ModalSheet
      open={open}
      onClose={onResume}
      title="Round Paused"
      subtitle="Timer is frozen. The secret word is safely hidden."
      closeLabel="Resume round"
    >
      <div className="flex flex-col gap-3">
        <TactileButton variant="correct" size="lg" fullWidth onClick={onResume}>
          <Play size={20} strokeWidth={2.75} aria-hidden="true" />
          Resume Round
        </TactileButton>

        <TactileButton variant="neutral" size="md" fullWidth onClick={onEditRules}>
          <Settings2 size={18} strokeWidth={2.5} aria-hidden="true" />
          Edit Teams &amp; Rules
        </TactileButton>

        <TactileButton variant="gold" size="md" fullWidth onClick={onFinishEarly}>
          <Trophy size={18} strokeWidth={2.5} aria-hidden="true" />
          Finish Early → Podium
        </TactileButton>

        <TactileButton variant="urgent" size="md" fullWidth onClick={onQuitToHub}>
          <Home size={18} strokeWidth={2.5} aria-hidden="true" />
          Quit to Hub (saves match)
        </TactileButton>
      </div>
    </ModalSheet>
  );
}
