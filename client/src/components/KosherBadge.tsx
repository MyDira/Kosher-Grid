import { CATEGORY_LABEL, type KosherCategory } from '../../../shared/constants';

const STYLES: Record<KosherCategory, string> = {
  meat: 'bg-meat-tint text-meat',
  dairy: 'bg-dairy-tint text-dairy',
  pareve: 'bg-pareve-tint text-pareve',
};

const DOTS: Record<KosherCategory, string> = {
  meat: 'bg-meat',
  dairy: 'bg-dairy',
  pareve: 'bg-pareve',
};

export default function KosherBadge({ category, size = 'sm' }: { category: KosherCategory; size?: 'sm' | 'lg' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${STYLES[category]} ${
        size === 'lg' ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOTS[category]}`} />
      {CATEGORY_LABEL[category]}
    </span>
  );
}
