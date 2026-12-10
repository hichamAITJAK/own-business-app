import {
    Download,
    Eye,
    Image as ImageIcon,
    MoreHorizontal,
    Pencil,
    Play,
    Trash2,
} from 'lucide-react';
import { useRef } from 'react';
import {
    BusinessChip,
    CATEGORY_LABEL,
    formatDuration,
    ProductChip,
    SectionChip,
    StatusChip,
} from '@/components/content/meta';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TableCell, TableRow } from '@/components/ui/table';
import { useInitials } from '@/hooks/use-initials';
import { useTranslation } from '@/hooks/use-translation';
import { formatRelativeTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ContentItem } from '@/types/content';

export type ItemActions = {
    onPreview: (item: ContentItem) => void;
    onEdit: (item: ContentItem) => void;
    onDelete: (item: ContentItem) => void;
};

/**
 * The file itself as a still: the image, or the video's first frames.
 * Videos play muted while hovered, so footage can be skimmed without
 * opening each one.
 */
export function ContentMedia({
    item,
    className,
    hoverPlay = false,
}: {
    item: ContentItem;
    className?: string;
    hoverPlay?: boolean;
}) {
    const video = useRef<HTMLVideoElement>(null);

    if (item.type === 'image') {
        return (
            <img
                src={item.url}
                alt=""
                loading="lazy"
                draggable={false}
                className={cn('size-full object-cover', className)}
            />
        );
    }

    return (
        <video
            ref={video}
            src={`${item.url}#t=0.5`}
            muted
            playsInline
            loop
            preload="metadata"
            aria-hidden
            className={cn('size-full object-cover', className)}
            onMouseEnter={
                hoverPlay
                    ? () => void video.current?.play().catch(() => {})
                    : undefined
            }
            onMouseLeave={
                hoverPlay
                    ? () => {
                          const el = video.current;

                          if (el) {
                              el.pause();
                              el.currentTime = 0.5;
                          }
                      }
                    : undefined
            }
        />
    );
}

function TypeTag({
    item,
    compact = false,
}: {
    item: ContentItem;
    compact?: boolean;
}) {
    const { t } = useTranslation();

    return (
        <span
            className={cn(
                'pointer-events-none absolute flex items-center gap-1 rounded-full bg-black/65 font-mono font-medium text-white tabular-nums backdrop-blur-sm',
                compact
                    ? 'bottom-1 left-1 h-[18px] px-1.5 text-[10px]'
                    : 'bottom-2 left-2 h-[22px] px-2 text-[11px]',
            )}
        >
            {item.type === 'video' ? (
                <>
                    <Play className="size-2.5 fill-current" />
                    {formatDuration(item.duration) || t('Video')}
                </>
            ) : (
                <>
                    <ImageIcon className="size-3" />
                    {!compact && t('Image')}
                </>
            )}
        </span>
    );
}

function Uploader({ item }: { item: ContentItem }) {
    const getInitials = useInitials();
    const name = item.uploader?.name ?? '—';

    return (
        <span className="flex min-w-0 items-center gap-1.5">
            <Avatar className="size-6">
                <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                    {item.uploader ? getInitials(name) : '?'}
                </AvatarFallback>
            </Avatar>
            <span className="truncate font-medium text-foreground/85">
                {name}
            </span>
        </span>
    );
}

function ItemMenu({
    item,
    actions,
}: {
    item: ContentItem;
    actions: ItemActions;
}) {
    const { t } = useTranslation();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="outline"
                    size="icon"
                    aria-label={t('More actions')}
                >
                    <MoreHorizontal />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onSelect={() => actions.onPreview(item)}>
                    <Eye />
                    {t('Preview')}
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <a href={item.download_url} download>
                        <Download />
                        {t('Download')}
                    </a>
                </DropdownMenuItem>
                {item.can.status && (
                    <DropdownMenuItem onSelect={() => actions.onEdit(item)}>
                        <Pencil />
                        {item.can.edit ? t('Edit details') : t('Change status')}
                    </DropdownMenuItem>
                )}
                {item.can.delete && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => actions.onDelete(item)}
                        >
                            <Trash2 />
                            {t('Delete')}
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function ContentCard({
    item,
    actions,
}: {
    item: ContentItem;
    actions: ItemActions;
}) {
    const { t } = useTranslation();

    return (
        <article className="group/card flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-[border-color,box-shadow] hover:border-primary/30 hover:shadow-[0_6px_20px_-8px_rgb(40_20_35/0.18)]">
            <button
                type="button"
                onClick={() => actions.onPreview(item)}
                aria-label={`${t('Preview')}: ${item.name}`}
                className="relative block aspect-[4/5] w-full overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
            >
                <ContentMedia item={item} hoverPlay />
                <span className="pointer-events-none absolute top-2 right-2 left-2 flex flex-wrap gap-1">
                    {item.sections.map((section) => (
                        <SectionChip
                            key={section}
                            section={section}
                            short
                            className="bg-card/95 shadow-[0_1px_3px_rgb(0_0_0/0.12)] backdrop-blur-sm"
                        />
                    ))}
                </span>
                <TypeTag item={item} />
                {item.is_new && (
                    <span className="pointer-events-none absolute right-2 bottom-2 inline-flex h-[22px] items-center rounded-full bg-[#F2602F] px-2 text-[11px] font-semibold text-white">
                        {t('New')}
                    </span>
                )}
                {item.type === 'video' && (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover/card:opacity-100">
                        <span className="flex size-12 items-center justify-center rounded-full bg-white/92 text-[#151215] shadow-[0_6px_18px_rgb(0_0_0/0.25)]">
                            <Play className="ml-0.5 size-5 fill-current" />
                        </span>
                    </span>
                )}
            </button>

            <div className="flex flex-1 flex-col gap-2.5 p-3">
                <p
                    dir="auto"
                    title={item.name}
                    className="line-clamp-2 min-h-[2.6em] text-sm leading-[1.3] font-semibold break-words"
                >
                    {item.name}
                </p>

                <div className="flex min-w-0 flex-wrap gap-1.5">
                    <BusinessChip business={item.business} />
                    <ProductChip product={item.product} />
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate">
                        {t(CATEGORY_LABEL[item.category])}
                    </span>
                    <StatusChip status={item.status} />
                </div>

                <div className="flex items-center gap-2 text-xs">
                    <Uploader item={item} />
                    <time
                        dateTime={item.created_at}
                        className="ml-auto flex-none text-muted-foreground tabular-nums"
                    >
                        {formatRelativeTime(item.created_at)}
                    </time>
                </div>

                <div className="mt-auto flex items-center gap-1.5 pt-1">
                    <Button
                        variant="secondary"
                        className="flex-1"
                        onClick={() => actions.onPreview(item)}
                    >
                        <Eye />
                        {t('Preview')}
                    </Button>
                    <Button
                        variant="outline"
                        size="icon"
                        asChild
                        aria-label={t('Download')}
                        title={t('Download')}
                    >
                        <a href={item.download_url} download>
                            <Download />
                        </a>
                    </Button>
                    <ItemMenu item={item} actions={actions} />
                </div>
            </div>
        </article>
    );
}

export function ContentRow({
    item,
    actions,
}: {
    item: ContentItem;
    actions: ItemActions;
}) {
    const { t } = useTranslation();

    return (
        <TableRow>
            <TableCell className="w-16 py-2">
                <button
                    type="button"
                    onClick={() => actions.onPreview(item)}
                    aria-label={`${t('Preview')}: ${item.name}`}
                    className="relative block h-[60px] w-12 overflow-hidden rounded-md bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                    <ContentMedia item={item} />
                    <TypeTag item={item} compact />
                </button>
            </TableCell>
            <TableCell className="max-w-[320px] min-w-[200px] whitespace-normal">
                <p
                    dir="auto"
                    className="line-clamp-2 font-semibold break-words"
                >
                    {item.name}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                    {t(CATEGORY_LABEL[item.category])}
                    {item.is_new && (
                        <span className="ml-1.5 font-semibold text-[#C9461A] dark:text-[#FFA07F]">
                            · {t('New')}
                        </span>
                    )}
                </p>
            </TableCell>
            <TableCell className="hidden md:table-cell">
                <div className="flex max-w-[260px] flex-col items-start gap-1">
                    <BusinessChip business={item.business} />
                    <ProductChip product={item.product} />
                </div>
            </TableCell>
            <TableCell className="hidden lg:table-cell">
                <div className="flex flex-col items-start gap-1">
                    {item.sections.map((section) => (
                        <SectionChip key={section} section={section} />
                    ))}
                </div>
            </TableCell>
            <TableCell className="hidden xl:table-cell">
                <div className="flex flex-col gap-1 text-xs">
                    <Uploader item={item} />
                    <time
                        dateTime={item.created_at}
                        className="pl-7.5 text-muted-foreground tabular-nums"
                    >
                        {formatRelativeTime(item.created_at)}
                    </time>
                </div>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
                <StatusChip status={item.status} />
            </TableCell>
            <TableCell className="w-px">
                <div className="flex justify-end gap-1.5">
                    <Button
                        variant="outline"
                        size="icon"
                        asChild
                        aria-label={t('Download')}
                        title={t('Download')}
                        className="hidden sm:inline-flex"
                    >
                        <a href={item.download_url} download>
                            <Download />
                        </a>
                    </Button>
                    <ItemMenu item={item} actions={actions} />
                </div>
            </TableCell>
        </TableRow>
    );
}
