import { Clapperboard, FolderOpen, Megaphone, Layers } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import type {
    ContentCategory,
    ContentSection,
    ContentStatus,
} from '@/types/content';

export const SECTIONS: ContentSection[] = ['raw', 'ads', 'social'];

export const SECTION_META: Record<
    ContentSection | 'all',
    {
        label: string;
        hint: string;
        icon: LucideIcon;
        chip: string;
        tile: string;
    }
> = {
    all: {
        label: 'All content',
        hint: 'Everything in the library. Pick a section to narrow it down.',
        icon: Layers,
        chip: 'bg-muted text-foreground',
        tile: 'bg-muted text-foreground',
    },
    raw: {
        label: 'Raw content',
        hint: 'Influencer videos, UGC, product videos, footage and product images, to make new creatives from.',
        icon: FolderOpen,
        chip: 'bg-muted text-foreground',
        tile: 'bg-muted text-foreground',
    },
    ads: {
        label: 'For ads',
        hint: 'Validated creatives, edited videos and ad images, ready to launch.',
        icon: Megaphone,
        chip: 'bg-[#F2602F]/12 text-[#C9461A] dark:text-[#FFA07F]',
        tile: 'bg-[#F2602F]/12 text-[#C9461A] dark:text-[#FFA07F]',
    },
    social: {
        label: 'For social media',
        hint: 'Content to publish on the social media accounts.',
        icon: Clapperboard,
        chip: 'bg-primary/10 text-primary dark:text-[#EEC5E0]',
        tile: 'bg-primary/10 text-primary dark:text-[#EEC5E0]',
    },
};

/** On a card: short labels. */
export const SECTION_SHORT: Record<ContentSection, string> = {
    raw: 'Raw',
    ads: 'Ads',
    social: 'Social',
};

export const SECTION_HINT_SHORT: Record<ContentSection, string> = {
    raw: 'Footage, influencers and UGC',
    ads: 'Ready for campaigns',
    social: 'To publish',
};

export const STATUSES: ContentStatus[] = [
    'new',
    'in_use',
    'ready',
    'to_publish',
    'published',
    'archived',
];

export const STATUS_META: Record<
    ContentStatus,
    { label: string; dot: string; chip: string }
> = {
    new: {
        label: 'New',
        dot: 'bg-primary dark:bg-[#EEC5E0]',
        chip: 'bg-primary/10 text-primary dark:text-[#EEC5E0]',
    },
    in_use: {
        label: 'In use',
        dot: 'bg-[#C27A0E]',
        chip: 'bg-[#EFA22C]/15 text-[#9A5F08] dark:text-[#F1B54E]',
    },
    ready: {
        label: 'Ready',
        dot: 'bg-[#16A08E]',
        chip: 'bg-[#16A08E]/12 text-[#0C7D6F] dark:text-[#5FD3C2]',
    },
    to_publish: {
        label: 'To publish',
        dot: 'bg-[#F2602F]',
        chip: 'bg-[#F2602F]/12 text-[#C9461A] dark:text-[#FFA07F]',
    },
    published: {
        label: 'Published',
        dot: 'bg-[#16A08E]',
        chip: 'bg-[#16A08E]/12 text-[#0C7D6F] dark:text-[#5FD3C2]',
    },
    archived: {
        label: 'Archived',
        dot: 'bg-muted-foreground/60',
        chip: 'bg-muted text-muted-foreground',
    },
};

export const CATEGORIES: ContentCategory[] = [
    'influencer',
    'ugc',
    'product_video',
    'footage',
    'product_image',
    'ad_creative',
    'ad_image',
    'social_post',
    'brand',
];

export const CATEGORY_LABEL: Record<ContentCategory, string> = {
    influencer: 'Influencer video',
    ugc: 'UGC',
    product_video: 'Product video',
    footage: 'Unedited footage',
    product_image: 'Product image',
    ad_creative: 'Ad creative',
    ad_image: 'Ad image',
    social_post: 'Social media post',
    brand: 'Brand content',
};

export const DEFAULT_STATUS: Record<ContentSection, ContentStatus> = {
    raw: 'new',
    ads: 'ready',
    social: 'to_publish',
};

export function defaultCategory(
    section: ContentSection,
    video: boolean,
): ContentCategory {
    if (section === 'ads') {
        return video ? 'ad_creative' : 'ad_image';
    }

    if (section === 'social') {
        return 'social_post';
    }

    return video ? 'footage' : 'product_image';
}

/** A steady colour per business, for its dot: businesses carry none. */
const BUSINESS_DOTS = [
    '#BE185D',
    '#1D4ED8',
    '#B45309',
    '#16A08E',
    '#7C3AED',
    '#F2602F',
    '#0E7490',
    '#49183C',
];

export const businessDot = (id: number) =>
    BUSINESS_DOTS[Math.abs(id) % BUSINESS_DOTS.length];

export const ROLE_LABEL: Record<string, string> = {
    super_admin: 'Super admin',
    account_manager: 'Account manager',
    creatives_editor: 'Creatives editor',
};

export function formatDuration(seconds: number | null): string {
    if (seconds === null) {
        return '';
    }

    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);

    return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatSize(bytes: number): string {
    if (bytes >= 1024 ** 3) {
        return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
    }

    return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function SectionChip({
    section,
    short = false,
    className,
}: {
    section: ContentSection;
    short?: boolean;
    className?: string;
}) {
    const { t } = useTranslation();
    const meta = SECTION_META[section];
    const Icon = meta.icon;

    return (
        <span
            className={cn(
                'inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-[11px] font-semibold whitespace-nowrap',
                meta.chip,
                className,
            )}
        >
            <Icon className="size-3" strokeWidth={2.4} />
            {t(short ? SECTION_SHORT[section] : meta.label)}
        </span>
    );
}

export function StatusChip({
    status,
    className,
}: {
    status: ContentStatus;
    className?: string;
}) {
    const { t } = useTranslation();
    const meta = STATUS_META[status];

    return (
        <span
            className={cn(
                'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap',
                meta.chip,
                className,
            )}
        >
            <span className={cn('size-1.5 rounded-full', meta.dot)} />
            {t(meta.label)}
        </span>
    );
}

export function BusinessChip({
    business,
    className,
}: {
    business: { id: number; name: string } | null;
    className?: string;
}) {
    if (!business) {
        return null;
    }

    return (
        <span
            className={cn(
                'inline-flex h-6 max-w-full min-w-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-xs font-medium text-foreground/85',
                className,
            )}
        >
            <span
                className="size-2 flex-none rounded-full"
                style={{ background: businessDot(business.id) }}
            />
            <span className="truncate">{business.name}</span>
        </span>
    );
}

export function ProductChip({
    product,
    className,
}: {
    product: { id: number; name: string } | null;
    className?: string;
}) {
    const { t } = useTranslation();

    return (
        <span
            className={cn(
                'inline-flex h-6 max-w-full min-w-0 items-center rounded-full px-2.5 text-xs font-medium',
                product
                    ? 'bg-primary/10 text-primary dark:text-[#EEC5E0]'
                    : 'bg-muted text-muted-foreground',
                className,
            )}
        >
            <span className="truncate">
                {product ? product.name : t('Brand content')}
            </span>
        </span>
    );
}
