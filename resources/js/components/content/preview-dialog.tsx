import {
    ChevronLeft,
    ChevronRight,
    Download,
    Pencil,
    Trash2,
    X,
} from 'lucide-react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import type { ItemActions } from '@/components/content/content-card';
import {
    BusinessChip,
    CATEGORY_LABEL,
    formatDuration,
    formatSize,
    ProductChip,
    ROLE_LABEL,
    SectionChip,
    StatusChip,
} from '@/components/content/meta';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { useTranslation } from '@/hooks/use-translation';
import { formatDateTime } from '@/lib/format';
import type { ContentItem } from '@/types/content';

/**
 * One item at full size, with every detail beside it. The arrows (and the
 * keyboard's) walk through the items on the page.
 */
export function PreviewDialog({
    items,
    index,
    onIndexChange,
    onClose,
    actions,
}: {
    items: ContentItem[];
    index: number | null;
    onIndexChange: (index: number) => void;
    onClose: () => void;
    actions: Pick<ItemActions, 'onEdit' | 'onDelete'>;
}) {
    const { t } = useTranslation();
    const item = index === null ? null : (items[index] ?? null);
    const hasPrev = index !== null && index > 0;
    const hasNext = index !== null && index < items.length - 1;

    useEffect(() => {
        if (index === null) {
            return;
        }

        const onKey = (event: KeyboardEvent) => {
            if (
                event.target instanceof HTMLVideoElement ||
                event.target instanceof HTMLInputElement
            ) {
                return;
            }

            if (event.key === 'ArrowLeft' && index > 0) {
                onIndexChange(index - 1);
            }

            if (event.key === 'ArrowRight' && index < items.length - 1) {
                onIndexChange(index + 1);
            }
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [index, items.length, onIndexChange]);

    return (
        <Dialog
            open={item !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent
                showCloseButton={false}
                className="flex h-[100dvh] max-h-none w-full max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-[min(88vh,820px)] sm:max-w-[min(1120px,calc(100%-2rem))] sm:rounded-xl md:flex-row"
            >
                {item && (
                    <>
                        <DialogClose asChild>
                            <Button
                                variant="outline"
                                size="icon"
                                aria-label={t('Close')}
                                className="absolute top-3 right-3 z-10 rounded-full bg-card shadow-[0_2px_8px_rgb(0_0_0/0.18)]"
                            >
                                <X />
                            </Button>
                        </DialogClose>
                        <div className="relative flex min-h-0 flex-[1.4] items-center justify-center bg-[#0F0C0F] p-4 max-md:max-h-[58dvh] max-md:min-h-[42dvh]">
                            {item.type === 'video' ? (
                                <video
                                    key={item.id}
                                    src={item.url}
                                    controls
                                    autoPlay
                                    playsInline
                                    className="max-h-full max-w-full rounded-lg bg-black"
                                />
                            ) : (
                                <img
                                    key={item.id}
                                    src={item.url}
                                    alt={item.name}
                                    className="max-h-full max-w-full rounded-lg object-contain"
                                />
                            )}
                            {items.length > 1 && (
                                <>
                                    <NavArrow
                                        side="left"
                                        disabled={!hasPrev}
                                        label={t('Previous')}
                                        onClick={() =>
                                            index !== null &&
                                            onIndexChange(index - 1)
                                        }
                                    />
                                    <NavArrow
                                        side="right"
                                        disabled={!hasNext}
                                        label={t('Next')}
                                        onClick={() =>
                                            index !== null &&
                                            onIndexChange(index + 1)
                                        }
                                    />
                                </>
                            )}
                        </div>

                        <aside className="flex min-h-0 w-full flex-col border-border bg-card md:w-[340px] md:flex-none md:border-l">
                            <div className="border-b border-border px-5 pt-5 pr-12 pb-4">
                                <DialogTitle
                                    dir="auto"
                                    className="text-base leading-snug font-semibold break-words"
                                >
                                    {item.name}
                                </DialogTitle>
                                <DialogDescription className="mt-1 font-mono text-xs tabular-nums">
                                    {(index ?? 0) + 1} / {items.length}
                                </DialogDescription>
                            </div>

                            <dl className="min-h-0 flex-1 overflow-y-auto text-sm">
                                <Detail label={t('Business')}>
                                    <BusinessChip business={item.business} />
                                </Detail>
                                <Detail label={t('Product')}>
                                    <ProductChip product={item.product} />
                                </Detail>
                                <Detail label={t('Sections')}>
                                    {item.sections.map((section) => (
                                        <SectionChip
                                            key={section}
                                            section={section}
                                        />
                                    ))}
                                </Detail>
                                <Detail label={t('Category')}>
                                    {t(CATEGORY_LABEL[item.category])}
                                </Detail>
                                <Detail label={t('Status')}>
                                    <StatusChip status={item.status} />
                                </Detail>
                                <Detail label={t('Uploaded by')}>
                                    {item.uploader ? (
                                        <span>
                                            {item.uploader.name}
                                            {ROLE_LABEL[item.uploader.role] && (
                                                <span className="text-muted-foreground">
                                                    {' · '}
                                                    {t(
                                                        ROLE_LABEL[
                                                            item.uploader.role
                                                        ],
                                                    )}
                                                </span>
                                            )}
                                        </span>
                                    ) : (
                                        '—'
                                    )}
                                </Detail>
                                <Detail label={t('Uploaded')}>
                                    <span className="tabular-nums">
                                        {formatDateTime(item.created_at)}
                                    </span>
                                </Detail>
                                <Detail label={t('File')}>
                                    <span className="font-mono text-xs tabular-nums">
                                        {t(
                                            item.type === 'video'
                                                ? 'Video'
                                                : 'Image',
                                        )}
                                        {item.duration !== null &&
                                            ` · ${formatDuration(item.duration)}`}
                                        {` · ${formatSize(item.size)}`}
                                    </span>
                                </Detail>
                            </dl>

                            <div className="flex gap-2 border-t border-border p-4">
                                <Button asChild className="flex-1" size="lg">
                                    <a href={item.download_url} download>
                                        <Download />
                                        {t('Download')}
                                    </a>
                                </Button>
                                {item.can.status && (
                                    <Button
                                        variant="outline"
                                        size="lg"
                                        onClick={() => actions.onEdit(item)}
                                    >
                                        <Pencil />
                                        {item.can.edit
                                            ? t('Edit')
                                            : t('Status')}
                                    </Button>
                                )}
                                {item.can.delete && (
                                    <Button
                                        variant="destructive"
                                        size="icon-lg"
                                        aria-label={t('Delete')}
                                        title={t('Delete')}
                                        onClick={() => actions.onDelete(item)}
                                    >
                                        <Trash2 />
                                    </Button>
                                )}
                            </div>
                        </aside>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex gap-3 border-b border-border/70 px-5 py-2.5 last:border-b-0">
            <dt className="w-24 flex-none pt-0.5 text-xs text-muted-foreground">
                {label}
            </dt>
            <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 font-medium break-words">
                {children}
            </dd>
        </div>
    );
}

function NavArrow({
    side,
    disabled,
    label,
    onClick,
}: {
    side: 'left' | 'right';
    disabled: boolean;
    label: string;
    onClick: () => void;
}) {
    const Icon = side === 'left' ? ChevronLeft : ChevronRight;

    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            className={`absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/14 text-white transition-colors outline-none hover:bg-white/26 focus-visible:ring-3 focus-visible:ring-white/50 disabled:pointer-events-none disabled:opacity-30 ${side === 'left' ? 'left-3' : 'right-3'}`}
        >
            <Icon className="size-5" />
        </button>
    );
}
