import { router } from '@inertiajs/react';
import { Bell, Film, Image as ImageIcon, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { toast } from 'sonner';
import {
    BusinessField,
    CategoryField,
    FieldError,
    GENERAL,
    ProductField,
    SectionPicker,
    StatusField,
} from '@/components/content/fields';
import {
    DEFAULT_STATUS,
    defaultCategory,
    formatDuration,
    formatSize,
} from '@/components/content/meta';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import { store } from '@/routes/content';
import type {
    ContentBusiness,
    ContentCategory,
    ContentProduct,
    ContentScope,
    ContentSection,
    ContentStatus,
} from '@/types/content';

type Pending = {
    key: string;
    file: File;
    name: string;
    type: 'video' | 'image' | null;
    url: string;
    duration: number | null;
    error: string | null;
    progress: number | null;
};

/** Who hears about an upload (PRD §3, Content), shown before sending. */
function notified(
    scope: ContentScope,
    sections: ContentSection[],
): string | null {
    if (scope === 'manager' && sections.includes('raw')) {
        return 'The super admin and the creatives editors will see it as new.';
    }

    if (scope === 'admin' && sections.includes('social')) {
        return 'The account managers and the creatives editors will see it as new.';
    }

    return null;
}

/**
 * Videos and images into the library, each stored once. They go up one
 * by one, each with its own progress, and share the business, product,
 * sections, category and status picked here.
 */
export function UploadDialog({
    open,
    onOpenChange,
    scope,
    businesses,
    products,
    limits,
    initial,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    scope: ContentScope;
    businesses: ContentBusiness[];
    products: ContentProduct[];
    limits: { video_mb: number; image_mb: number };
    initial: {
        section: ContentSection | null;
        business: number | null;
        product: string | null;
    };
}) {
    const { t } = useTranslation();
    const input = useRef<HTMLInputElement>(null);
    // The parent remounts this dialog (a new key) each time it opens, so
    // the form starts from what the page is filtered on.
    const [files, setFiles] = useState<Pending[]>([]);
    const [sections, setSections] = useState<ContentSection[]>([
        initial.section ?? 'raw',
    ]);
    const [business, setBusiness] = useState<number | null>(
        initial.business ?? (businesses.length === 1 ? businesses[0].id : null),
    );
    const [product, setProduct] = useState<string>(
        initial.product && initial.product !== GENERAL
            ? initial.product
            : GENERAL,
    );
    const [category, setCategory] = useState<ContentCategory | null>(null);
    const [status, setStatus] = useState<ContentStatus | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [sending, setSending] = useState(false);
    const [dragging, setDragging] = useState(false);

    // Object URLs of the previews are freed with the dialog.
    const urls = useRef<string[]>([]);
    useEffect(() => {
        const list = urls.current;

        return () => list.forEach((url) => URL.revokeObjectURL(url));
    }, []);

    const good = files.filter((file) => !file.error);
    const firstSection = sections[0] ?? 'raw';
    const firstIsVideo = (good[0]?.type ?? 'video') === 'video';
    const shownCategory =
        category ?? defaultCategory(firstSection, firstIsVideo);
    const shownStatus = status ?? DEFAULT_STATUS[firstSection];
    const notice = notified(scope, sections);

    const addFiles = (list: File[]) => {
        const added: Pending[] = list.map((file) => {
            const type = file.type.startsWith('video/')
                ? 'video'
                : file.type.startsWith('image/')
                  ? 'image'
                  : null;
            const url = type ? URL.createObjectURL(file) : '';

            if (url) {
                urls.current.push(url);
            }

            const max =
                (type === 'video' ? limits.video_mb : limits.image_mb) *
                1024 *
                1024;
            const error = !type
                ? t('Not a video or an image.')
                : file.size > max
                  ? t('Too large (:size). :max MB at most.', {
                        size: formatSize(file.size),
                        max: String(
                            type === 'video'
                                ? limits.video_mb
                                : limits.image_mb,
                        ),
                    })
                  : null;

            return {
                key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
                file,
                name: file.name.replace(/\.[^.]+$/, ''),
                type,
                url,
                duration: null,
                error,
                progress: null,
            };
        });

        // A video's length, read from the file in the browser.
        added
            .filter((item) => item.type === 'video' && !item.error)
            .forEach((item) => {
                const probe = document.createElement('video');
                probe.preload = 'metadata';
                probe.onloadedmetadata = () => {
                    if (Number.isFinite(probe.duration)) {
                        setFiles((current) =>
                            current.map((f) =>
                                f.key === item.key
                                    ? {
                                          ...f,
                                          duration: Math.round(probe.duration),
                                      }
                                    : f,
                            ),
                        );
                    }
                };
                probe.src = item.url;
            });

        setFiles((current) => [...current, ...added]);
        setErrors((current) => ({ ...current, files: '' }));
    };

    const update = (key: string, patch: Partial<Pending>) =>
        setFiles((current) =>
            current.map((file) =>
                file.key === key ? { ...file, ...patch } : file,
            ),
        );

    const sendOne = (file: Pending) =>
        new Promise<Record<string, string> | null>((resolve) => {
            router.post(
                store().url,
                {
                    file: file.file,
                    name: file.name.trim() || file.file.name,
                    business_id: business,
                    product_id: product === GENERAL ? null : Number(product),
                    sections,
                    category: shownCategory,
                    status: shownStatus,
                    duration: file.duration,
                },
                {
                    forceFormData: true,
                    preserveScroll: true,
                    preserveState: true,
                    only: ['items', 'counts', 'uploaders', 'contentNew'],
                    onStart: () => update(file.key, { progress: 0 }),
                    onProgress: (event) =>
                        update(file.key, {
                            progress: (event?.percentage ?? 0) / 100,
                        }),
                    onSuccess: () => resolve(null),
                    onError: (errs) => resolve(errs as Record<string, string>),
                },
            );
        });

    const submit = async () => {
        const problems: Record<string, string> = {};

        if (good.length === 0) {
            problems.files = t('Add at least one video or image.');
        }

        if (sections.length === 0) {
            problems.sections = t('Choose at least one section.');
        }

        if (!business) {
            problems.business_id = t('Choose a business.');
        }

        setErrors(problems);

        if (Object.keys(problems).length > 0) {
            return;
        }

        setSending(true);
        let sent = 0;

        for (const file of good) {
            const errs = await sendOne(file);

            if (errs === null) {
                sent++;
                setFiles((current) =>
                    current.filter((f) => f.key !== file.key),
                );
                continue;
            }

            const shared = errs.business_id ?? errs.product_id ?? errs.sections;

            if (shared) {
                // Nothing else can go through either: stop and show it.
                setErrors({
                    business_id: errs.business_id ?? '',
                    product_id: errs.product_id ?? '',
                    sections: errs.sections ?? '',
                });
                update(file.key, { progress: null });
                break;
            }

            update(file.key, {
                progress: null,
                error:
                    errs.file ??
                    Object.values(errs)[0] ??
                    t('This file could not be uploaded.'),
            });
        }

        setSending(false);

        if (sent > 0) {
            toast.success(
                t(':count file(s) uploaded', { count: String(sent) }),
            );
        }

        if (sent === good.length) {
            onOpenChange(false);
        }
    };

    const onDrop = (event: DragEvent) => {
        event.preventDefault();
        setDragging(false);

        if (!sending) {
            addFiles(Array.from(event.dataTransfer.files));
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => !sending && onOpenChange(next)}
        >
            <DialogContent className="flex max-h-[min(92dvh,900px)] flex-col gap-0 p-0 sm:max-w-[720px]">
                <DialogHeader className="border-b border-border px-5 py-4">
                    <DialogTitle className="text-lg">
                        {t('Upload content')}
                    </DialogTitle>
                    <DialogDescription>
                        {t(
                            'Videos and images, stored once and shared with the team.',
                        )}
                    </DialogDescription>
                </DialogHeader>

                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto bg-muted/30 px-5 py-5">
                    <section className="space-y-3">
                        <h3 className="text-sm font-semibold">
                            {t('Files')}
                            {good.length > 0 && (
                                <span className="ml-1.5 font-mono text-xs font-medium text-muted-foreground tabular-nums">
                                    {good.length}
                                </span>
                            )}
                        </h3>
                        <button
                            type="button"
                            disabled={sending}
                            onClick={() => input.current?.click()}
                            onDragOver={(event) => {
                                event.preventDefault();
                                setDragging(true);
                            }}
                            onDragLeave={() => setDragging(false)}
                            onDrop={onDrop}
                            className={cn(
                                'flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed bg-card px-4 py-6 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60',
                                dragging
                                    ? 'border-primary bg-primary/[0.06]'
                                    : 'border-primary/30 hover:border-primary/60',
                                errors.files && 'border-destructive/60',
                            )}
                        >
                            <Upload className="size-6 text-primary dark:text-[#EEC5E0]" />
                            <span className="text-[15px] font-semibold text-primary dark:text-[#EEC5E0]">
                                {t('Choose videos or images')}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {t(
                                    'or drop them here · videos up to :video MB · images up to :image MB',
                                    {
                                        video: String(limits.video_mb),
                                        image: String(limits.image_mb),
                                    },
                                )}
                            </span>
                        </button>
                        <input
                            ref={input}
                            type="file"
                            accept="video/*,image/*"
                            multiple
                            hidden
                            onChange={(event) => {
                                addFiles(Array.from(event.target.files ?? []));
                                event.target.value = '';
                            }}
                        />
                        <FieldError message={errors.files} />

                        {files.length > 0 && (
                            <ul className="space-y-2">
                                {files.map((file) => (
                                    <FileRow
                                        key={file.key}
                                        file={file}
                                        sending={sending}
                                        onRename={(name) =>
                                            update(file.key, { name })
                                        }
                                        onRemove={() =>
                                            setFiles((current) =>
                                                current.filter(
                                                    (f) => f.key !== file.key,
                                                ),
                                            )
                                        }
                                    />
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className="space-y-3">
                        <h3 className="text-sm font-semibold">
                            {t('Where does it go?')}
                        </h3>
                        <SectionPicker
                            value={sections}
                            onChange={(next) => {
                                setSections(next);
                                setErrors((current) => ({
                                    ...current,
                                    sections: '',
                                }));
                            }}
                            invalid={Boolean(errors.sections)}
                        />
                        <FieldError message={errors.sections} />
                    </section>

                    <section className="space-y-3">
                        <h3 className="text-sm font-semibold">
                            {t('Business and product')}
                            {good.length > 1 && (
                                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                    ·{' '}
                                    {t('for all :count files', {
                                        count: String(good.length),
                                    })}
                                </span>
                            )}
                        </h3>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <BusinessField
                                id="content-upload-business"
                                businesses={businesses}
                                value={business}
                                onChange={(next) => {
                                    setBusiness(next);
                                    setProduct(GENERAL);
                                    setErrors((current) => ({
                                        ...current,
                                        business_id: '',
                                    }));
                                }}
                                error={errors.business_id}
                            />
                            <ProductField
                                id="content-upload-product"
                                products={products}
                                businessId={business}
                                value={product}
                                onChange={setProduct}
                                error={errors.product_id}
                            />
                            <CategoryField
                                id="content-upload-category"
                                value={shownCategory}
                                onChange={setCategory}
                            />
                            <StatusField
                                id="content-upload-status"
                                value={shownStatus}
                                onChange={setStatus}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {t(
                                'Only the products of this business are listed. Keep “Brand content” for videos and images of the brand as a whole.',
                            )}
                        </p>
                    </section>
                </div>

                <DialogFooter className="m-0 flex-row flex-wrap items-center gap-2 rounded-b-xl border-t border-border bg-card px-5 py-3.5 sm:justify-end">
                    <p className="mr-auto flex min-w-0 flex-1 basis-56 items-center gap-1.5 text-xs text-muted-foreground">
                        {notice && (
                            <>
                                <Bell className="size-3.5 flex-none" />
                                {t(notice)}
                            </>
                        )}
                    </p>
                    <Button
                        variant="outline"
                        size="lg"
                        disabled={sending}
                        onClick={() => onOpenChange(false)}
                    >
                        {t('Cancel')}
                    </Button>
                    <Button size="lg" disabled={sending} onClick={submit}>
                        {sending ? <Spinner /> : <Upload />}
                        {sending
                            ? t('Uploading…')
                            : t('Upload :count file(s)', {
                                  count: String(good.length),
                              })}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function FileRow({
    file,
    sending,
    onRename,
    onRemove,
}: {
    file: Pending;
    sending: boolean;
    onRename: (name: string) => void;
    onRemove: () => void;
}) {
    const { t } = useTranslation();
    const Icon = file.type === 'image' ? ImageIcon : Film;

    return (
        <li
            className={cn(
                'flex items-center gap-3 rounded-lg border bg-card p-2',
                file.error
                    ? 'border-destructive/40 bg-destructive/5'
                    : 'border-border',
            )}
        >
            <span className="relative flex h-[60px] w-12 flex-none items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
                {file.error || !file.url ? (
                    <Icon className="size-5" />
                ) : file.type === 'video' ? (
                    <video
                        src={`${file.url}#t=0.3`}
                        muted
                        playsInline
                        preload="metadata"
                        className="size-full object-cover"
                    />
                ) : (
                    <img
                        src={file.url}
                        alt=""
                        className="size-full object-cover"
                    />
                )}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                {file.error ? (
                    <span className="truncate text-sm font-medium">
                        {file.file.name}
                    </span>
                ) : (
                    <Input
                        value={file.name}
                        onChange={(event) => onRename(event.target.value)}
                        disabled={sending}
                        dir="auto"
                        aria-label={t('Name')}
                        maxLength={160}
                        className="h-8"
                    />
                )}
                <span
                    className={cn(
                        'text-xs',
                        file.error
                            ? 'font-medium text-destructive'
                            : 'font-mono text-muted-foreground tabular-nums',
                    )}
                >
                    {file.error ??
                        [
                            t(file.type === 'video' ? 'Video' : 'Image'),
                            formatSize(file.file.size),
                            file.duration !== null &&
                                formatDuration(file.duration),
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                </span>
                {file.progress !== null && (
                    <span
                        className="h-1 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-valuenow={Math.round(file.progress * 100)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={t('Upload progress')}
                    >
                        <span
                            className="block h-full rounded-full bg-primary transition-[width]"
                            style={{ width: `${file.progress * 100}%` }}
                        />
                    </span>
                )}
            </span>
            {!sending && (
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={onRemove}
                    aria-label={t('Remove')}
                >
                    <X />
                </Button>
            )}
        </li>
    );
}
