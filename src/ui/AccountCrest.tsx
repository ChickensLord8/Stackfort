import type { CrestEmblemId } from '../shared/playerProfile';
import {
  AccountCrestIcon,
  CrownIcon,
  InfinityIcon,
  ShieldIcon,
  SwordFlameIcon,
  TrophyIcon,
} from './Icons';

export function AccountCrest({
  emblemId,
  className = 'h-5 w-5',
}: {
  emblemId: CrestEmblemId;
  className?: string;
}) {
  switch (emblemId) {
    case 'shield':
      return <ShieldIcon className={className} />;
    case 'crown':
      return <CrownIcon className={className} />;
    case 'trophy':
      return <TrophyIcon className={className} />;
    case 'flame':
      return <SwordFlameIcon className={className} />;
    case 'infinity':
      return <InfinityIcon className={`${className} text-[#c084fc]`} />;
    case 'crest':
    default:
      return <AccountCrestIcon className={className} />;
  }
}
