import { router } from '@inertiajs/react';
import {
    CalendarIcon,
    ChevronLeft,
    ChevronRight,
    Film,
    Image as ImageIcon,
    LayoutGrid,
    List,
    Search,
    SlidersHorizontal,
    Upload,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ContentCard, ContentRow } from '@/components/content/content-card';
import type { ItemActions } from '@/components/content/content-card';
import { EditDialog } from '@/components/content/edit-dialog';
import { GENERAL } from '@/components/content/fields';
import {
    ROLE_LABEL,
    SECTION_META,
    SECTIONS,
    STATUS_META,
    STATUSES,
} from '@/components/content/meta';
import { PreviewDialog } from '@/components/content/preview-dialog';
import { UploadDialog } from '@/components/content/upload-dialog';
import {
    PILL_TABS_COUNT,
    PILL_TABS_LIST,
    PILL_TABS_TRIGGER,
} from '@/components/pill-tabs';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import {
    Table,
    TableBody,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTranslation } from '@/hooks/use-translation';
import { formatDateRange } from '@/lib/format';
import { cn } from '@/lib/utils';
import { destroy } from '@/routes/content';
import type {
    ContentFilters,
    ContentItem,
    ContentLibraryProps,
    ContentSection,
} from '@/types/content';

type View = 'grid' | 'list';

const VIEW_KEY = 'easyflow.content.view';
const ALL = 'all';
const RELOAD = ['items', 'counts', 'filters'];

const SUBTITLE: Record<ContentLibraryProps['scope'], string> = {
    admin: 'One shared library of raw footage, ad creatives and social media content, for every business.',
    manager:
        'The shared library of your businesses: upload what influencers and creators send, find what is ready.',
    editor: 'Raw footage to edit, and the ads and social media content of every business.',
};

/** Y-m-d in the viewer's zone (toISOString would shift the day). */
function ymd(date: Date): string {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
    ].join('-');
}

function fromYmd(value: string | null): Date | undefined {
    if (!value) {
        return undefined;
    }

    const [y, m, d] = value.split('-').map(Number);

    return y && m && d ? new Date(y, m - 1, d) : undefined;
}

/** The query string for a set of filters: empty values left out. */
function toQuery(filters: ContentFilters): Record<string, string> {
    const query: Record<string, string> = {};

    for (const [key, value] of Object.entries(filters)) {
        if (
            value === null ||
            value === '' ||
            (key === 'sort' && value === 'new')
        ) {
            continue;
        }

        query[key] = String(value);
    }

    return query;
}

/**
 * The shared Content library: the super admin's, an account manager's
 * and a creatives editor's page all render this. Filters live in the URL
 * and are applied on the server; the section tabs count across them.
 */
export function ContentLibrary(props: ContentLibraryProps) {
    const { scope, items, counts, filters, businesses, products } = props;
    const { t } = useTranslation();

    const [view, setView] = useState<View>(() =>
        typeof window !== 'undefined' &&
        window.localStorage.getItem(VIEW_KEY) === 'list'
            ? 'list'
            : 'grid',
    );
    const [search, setSearch] = useState(filters.q);
    const [uploadKey, setUploadKey] = useState<number | null>(null);
    const [previewIndex, setPreviewIndex] = useState<number | null>(null);
    const [editing, setEditing] = useState<ContentItem | null>(null);
    const [deleting, setDeleting] = useState<ContentItem | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);

    const apply = (patch: Partial<ContentFilters>) => {
        const next = { ...filters, ...patch };

        // A product belongs to one business: picking it picks the business.
        if (patch.product && patch.product !== GENERAL && !next.business) {
            next.business =
                products.find((p) => String(p.id) === patch.product)
                    ?.business_id ?? null;
        }

        router.get(window.location.pathname, toQuery(next), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: RELOAD,
        });
    };

    // Typing filters after a short pause, not on each key.
    useEffect(() => {
        if (search.trim() === filters.q) {
            return;
        }

        const timer = window.setTimeout(
            () =>
                router.get(
                    window.location.pathname,
                    toQuery({ ...filters, q: search.trim() }),
                    {
                        preserveState: true,
                        preserveScroll: true,
                        replace: true,
                        only: RELOAD,
                    },
                ),
            300,
        );

        return () => window.clearTimeout(timer);
    }, [search, filters]);

    const changeView = (next: View) => {
        setView(next);
        window.localStorage.setItem(VIEW_KEY, next);
    };

    const actions: ItemActions = {
        onPreview: (item) =>
            setPreviewIndex(items.data.findIndex((i) => i.id === item.id)),
        onEdit: (item) => {
            setPreviewIndex(null);
            setEditing(item);
        },
        onDelete: (item) => setDeleting(item),
    };

    const confirmDelete = () => {
        if (!deleting) {
            return;
        }

        const id = deleting.id;
        router.delete(destroy(id).url, {
            preserveScroll: true,
            preserveState: true,
            only: ['items', 'counts', 'uploaders'],
            onSuccess: () => {
                setDeleting(null);
                setPreviewIndex(null);
            },
        });
    };

    const section = filters.section ?? ALL;
    const activeCount = [
        filters.business,
        filters.product,
        filters.type,
        filters.by,
        filters.status,
        filters.from || filters.to,
    ].filter(Boolean).length;
    const anyFilter = activeCount > 0 || filters.q !== '';
    const libraryEmpty = counts.all === 0 && !anyFilter;

    const chips = activeChips(props, t);

    const controls = (
        <FilterControls {...props} apply={apply} stacked={false} />
    );

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        {t('Content')}
                    </h1>
                    <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground">
                        {t(SUBTITLE[scope])}
                    </p>
                </div>
                <Button
                    size="lg"
                    className="max-sm:w-full"
                    onClick={() => setUploadKey(Date.now())}
                >
                    <Upload />
                    {t('Upload content')}
                </Button>
            </div>

            <section className="rounded-xl border border-border bg-card shadow-xs">
                <div className="flex flex-col gap-3 border-b border-border px-4 pt-4 pb-3.5 sm:px-5">
                    <Tabs
                        value={section}
                        onValueChange={(value: string) =>
                            apply({
                                section:
                                    value === ALL
                                        ? null
                                        : (value as ContentSection),
                            })
                        }
                    >
                        <TabsList className={PILL_TABS_LIST}>
                            {([ALL, ...SECTIONS] as const).map((key) => {
                                const meta = SECTION_META[key];
                                const Icon = meta.icon;

                                return (
                                    <TabsTrigger
                                        key={key}
                                        value={key}
                                        className={PILL_TABS_TRIGGER}
                                    >
                                        <Icon className="size-4" />
                                        <span>{t(meta.label)}</span>
                                        <span className={PILL_TABS_COUNT}>
                                            {counts[key]}
                                        </span>
                                    </TabsTrigger>
                                );
                            })}
                        </TabsList>
                    </Tabs>
                    <p className="text-sm text-muted-foreground">
                        {t(
                            SECTION_META[section as ContentSection | 'all']
                                .hint,
                        )}
                    </p>
                </div>

                <div className="flex flex-col gap-3 px-4 py-3.5 sm:px-5">
                    <div className="flex flex-wrap items-end gap-2.5">
                        <InputGroup className="h-9 w-full sm:w-auto sm:min-w-[260px] sm:flex-1 lg:max-w-[340px]">
                            <InputGroupAddon>
                                <Search />
                            </InputGroupAddon>
                            <InputGroupInput
                                type="search"
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder={t(
                                    'Search by name, product, business…',
                                )}
                                aria-label={t('Search')}
                            />
                        </InputGroup>

                        <div className="hidden flex-wrap items-end gap-2.5 lg:flex">
                            {controls}
                        </div>

                        <Button
                            variant="outline"
                            className="h-9 lg:hidden"
                            onClick={() => setSheetOpen(true)}
                        >
                            <SlidersHorizontal />
                            {t('Filters')}
                            {activeCount > 0 && (
                                <span className="rounded-full bg-primary px-1.5 font-mono text-[11px] leading-[18px] text-primary-foreground tabular-nums">
                                    {activeCount}
                                </span>
                            )}
                        </Button>

                        <div className="ml-auto flex items-end gap-2">
                            <Select
                                value={filters.sort}
                                onValueChange={(value) =>
                                    apply({
                                        sort: value as ContentFilters['sort'],
                                    })
                                }
                            >
                                <SelectTrigger
                                    className="h-9 w-40 max-sm:hidden"
                                    aria-label={t('Sort')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent align="end">
                                    <SelectItem value="new">
                                        {t('Newest first')}
                                    </SelectItem>
                                    <SelectItem value="old">
                                        {t('Oldest first')}
                                    </SelectItem>
                                    <SelectItem value="name">
                                        {t('Name A–Z')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <ToggleGroup
                                type="single"
                                variant="outline"
                                value={view}
                                onValueChange={(value) =>
                                    value && changeView(value as View)
                                }
                                aria-label={t('View')}
                                className="max-sm:hidden"
                            >
                                <ToggleGroupItem
                                    value="grid"
                                    aria-label={t('Grid')}
                                    title={t('Grid')}
                                    className="h-9 w-9"
                                >
                                    <LayoutGrid />
                                </ToggleGroupItem>
                                <ToggleGroupItem
                                    value="list"
                                    aria-label={t('List')}
                                    title={t('List')}
                                    className="h-9 w-9"
                                >
                                    <List />
                                </ToggleGroupItem>
                            </ToggleGroup>
                        </div>
                    </div>

                    <div
                        className="flex min-h-7 flex-wrap items-center gap-1.5"
                        aria-live="polite"
                    >
                        <span className="mr-1 font-mono text-xs font-medium text-muted-foreground tabular-nums">
                            {t(':count result(s)', {
                                count: String(items.total),
                            })}
                        </span>
                        {filters.q && (
                            <FilterChip
                                label={`“${filters.q}”`}
                                onRemove={() => {
                                    setSearch('');
                                    apply({ q: '' });
                                }}
                            />
                        )}
                        {chips.map((chip) => (
                            <FilterChip
                                key={chip.key}
                                label={chip.label}
                                onRemove={() => apply(chip.clear)}
                            />
                        ))}
                        {anyFilter && (
                            <Button
                                variant="link"
                                size="sm"
                                className="h-7 px-1.5"
                                onClick={() => {
                                    setSearch('');
                                    apply(CLEARED);
                                }}
                            >
                                {t('Clear all')}
                            </Button>
                        )}
                    </div>
                </div>
            </section>

            {items.data.length === 0 ? (
                <Empty className="min-h-[300px] border border-border bg-card">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            {libraryEmpty ? <Film /> : <Search />}
                        </EmptyMedia>
                        <EmptyTitle>
                            {libraryEmpty
                                ? t('The library is empty')
                                : anyFilter
                                  ? t('Nothing matches these filters')
                                  : t('This section is empty')}
                        </EmptyTitle>
                        <EmptyDescription>
                            {libraryEmpty
                                ? t(
                                      'Upload the first videos and images: influencer content, footage, ads or posts.',
                                  )
                                : anyFilter
                                  ? t(
                                        'Try another product, or clear some filters.',
                                    )
                                  : t(
                                        'Upload content to this section, or file existing content here from its details.',
                                    )}
                        </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                        {anyFilter ? (
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setSearch('');
                                    apply(CLEARED);
                                }}
                            >
                                {t('Clear all')}
                            </Button>
                        ) : (
                            <Button onClick={() => setUploadKey(Date.now())}>
                                <Upload />
                                {t('Upload content')}
                            </Button>
                        )}
                    </EmptyContent>
                </Empty>
            ) : view === 'list' ? (
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="w-16" />
                                <TableHead>{t('File')}</TableHead>
                                <TableHead className="hidden md:table-cell">
                                    {t('Business · product')}
                                </TableHead>
                                <TableHead className="hidden lg:table-cell">
                                    {t('Section')}
                                </TableHead>
                                <TableHead className="hidden xl:table-cell">
                                    {t('Uploaded by')}
                                </TableHead>
                                <TableHead className="hidden sm:table-cell">
                                    {t('Status')}
                                </TableHead>
                                <TableHead />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.data.map((item) => (
                                <ContentRow
                                    key={item.id}
                                    item={item}
                                    actions={actions}
                                />
                            ))}
                        </TableBody>
                    </Table>
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                    {items.data.map((item) => (
                        <ContentCard
                            key={item.id}
                            item={item}
                            actions={actions}
                        />
                    ))}
                </div>
            )}

            {items.last_page > 1 && (
                <nav
                    aria-label={t('Pages')}
                    className="flex items-center justify-between gap-3"
                >
                    <Button
                        variant="outline"
                        disabled={!items.prev_page_url}
                        onClick={() =>
                            items.prev_page_url &&
                            router.get(
                                items.prev_page_url,
                                {},
                                { only: RELOAD },
                            )
                        }
                    >
                        <ChevronLeft />
                        {t('Previous')}
                    </Button>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {items.current_page} / {items.last_page}
                    </span>
                    <Button
                        variant="outline"
                        disabled={!items.next_page_url}
                        onClick={() =>
                            items.next_page_url &&
                            router.get(
                                items.next_page_url,
                                {},
                                { only: RELOAD },
                            )
                        }
                    >
                        {t('Next')}
                        <ChevronRight />
                    </Button>
                </nav>
            )}

            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetContent
                    side="bottom"
                    className="max-h-[88dvh] rounded-t-2xl"
                >
                    <SheetHeader>
                        <SheetTitle>{t('Filters')}</SheetTitle>
                        <SheetDescription>
                            {t(':count result(s)', {
                                count: String(items.total),
                            })}
                        </SheetDescription>
                    </SheetHeader>
                    <div className="grid gap-4 overflow-y-auto px-4">
                        <FilterControls {...props} apply={apply} stacked />
                        <div className="grid gap-1.5">
                            <Label htmlFor="content-sheet-sort">
                                {t('Sort')}
                            </Label>
                            <Select
                                value={filters.sort}
                                onValueChange={(value) =>
                                    apply({
                                        sort: value as ContentFilters['sort'],
                                    })
                                }
                            >
                                <SelectTrigger
                                    id="content-sheet-sort"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="new">
                                        {t('Newest first')}
                                    </SelectItem>
                                    <SelectItem value="old">
                                        {t('Oldest first')}
                                    </SelectItem>
                                    <SelectItem value="name">
                                        {t('Name A–Z')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <SheetFooter className="flex-row">
                        <Button
                            variant="outline"
                            size="lg"
                            className="flex-1"
                            disabled={!anyFilter}
                            onClick={() => {
                                setSearch('');
                                apply(CLEARED);
                            }}
                        >
                            {t('Clear all')}
                        </Button>
                        <Button
                            size="lg"
                            className="flex-1"
                            onClick={() => setSheetOpen(false)}
                        >
                            {t('Show :count results', {
                                count: String(items.total),
                            })}
                        </Button>
                    </SheetFooter>
                </SheetContent>
            </Sheet>

            {uploadKey !== null && (
                <UploadDialog
                    key={uploadKey}
                    open
                    onOpenChange={(open) => !open && setUploadKey(null)}
                    scope={scope}
                    businesses={businesses}
                    products={products}
                    limits={props.limits}
                    initial={{
                        section: filters.section,
                        business: filters.business,
                        product: filters.product,
                    }}
                />
            )}

            <PreviewDialog
                items={items.data}
                index={previewIndex}
                onIndexChange={setPreviewIndex}
                onClose={() => setPreviewIndex(null)}
                actions={actions}
            />

            <EditDialog
                key={editing?.id ?? 'none'}
                item={editing}
                onClose={() => setEditing(null)}
                businesses={businesses}
                products={products}
            />

            <AlertDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('Delete this content?')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                '“:name” and its file are removed from every section, for everyone.',
                                { name: deleting?.name ?? '' },
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={(event) => {
                                event.preventDefault();
                                confirmDelete();
                            }}
                        >
                            {t('Delete')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

const CLEARED: Partial<ContentFilters> = {
    q: '',
    business: null,
    product: null,
    type: null,
    by: null,
    status: null,
    from: null,
    to: null,
};

type Chip = { key: string; label: string; clear: Partial<ContentFilters> };

function activeChips(
    { filters, businesses, products, uploaders }: ContentLibraryProps,
    t: ReturnType<typeof useTranslation>['t'],
): Chip[] {
    const chips: Chip[] = [];

    if (filters.business) {
        const business = businesses.find((b) => b.id === filters.business);
        chips.push({
            key: 'business',
            label: business?.name ?? t('Business'),
            clear: { business: null, product: null },
        });
    }

    if (filters.product) {
        chips.push({
            key: 'product',
            label:
                filters.product === GENERAL
                    ? t('Brand content')
                    : (products.find((p) => String(p.id) === filters.product)
                          ?.name ?? t('Product')),
            clear: { product: null },
        });
    }

    if (filters.type) {
        chips.push({
            key: 'type',
            label: t(filters.type === 'video' ? 'Videos' : 'Images'),
            clear: { type: null },
        });
    }

    if (filters.by) {
        chips.push({
            key: 'by',
            label: `${t('Uploaded by')}: ${uploaders.find((u) => u.id === filters.by)?.name ?? '—'}`,
            clear: { by: null },
        });
    }

    if (filters.status) {
        chips.push({
            key: 'status',
            label: t(STATUS_META[filters.status].label),
            clear: { status: null },
        });
    }

    if (filters.from || filters.to) {
        chips.push({
            key: 'date',
            label:
                filters.from && filters.to
                    ? formatDateRange(filters.from, filters.to)
                    : (filters.from ?? filters.to ?? ''),
            clear: { from: null, to: null },
        });
    }

    return chips;
}

function FilterChip({
    label,
    onRemove,
}: {
    label: string;
    onRemove: () => void;
}) {
    const { t } = useTranslation();

    return (
        <span className="inline-flex h-7 max-w-[260px] items-center gap-1 rounded-full bg-primary/10 pr-1 pl-2.5 text-xs font-semibold text-primary dark:text-[#EEC5E0]">
            <span className="truncate">{label}</span>
            <button
                type="button"
                onClick={onRemove}
                aria-label={`${t('Remove')}: ${label}`}
                className="flex size-5 flex-none items-center justify-center rounded-full outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring/60"
            >
                <X className="size-3" strokeWidth={2.5} />
            </button>
        </span>
    );
}

/**
 * Business, product, type, uploader, status and date. In a row on wide
 * screens, stacked in the bottom sheet on phones.
 */
function FilterControls({
    filters,
    businesses,
    products,
    uploaders,
    apply,
    stacked,
}: ContentLibraryProps & {
    apply: (patch: Partial<ContentFilters>) => void;
    stacked: boolean;
}) {
    const { t } = useTranslation();
    const id = (name: string) => `content-${stacked ? 'sheet' : 'bar'}-${name}`;
    const wide = stacked ? 'w-full' : '';

    const shownProducts = filters.business
        ? products.filter((p) => p.business_id === filters.business)
        : products;

    const field = (name: string, label: string, control: ReactNode) => (
        <div className="grid gap-1.5">
            <Label htmlFor={id(name)} className="text-xs text-muted-foreground">
                {label}
            </Label>
            {control}
        </div>
    );

    return (
        <>
            {businesses.length > 1 &&
                field(
                    'business',
                    t('Business'),
                    <Select
                        value={
                            filters.business ? String(filters.business) : ALL
                        }
                        onValueChange={(value) =>
                            apply({
                                business: value === ALL ? null : Number(value),
                                product: null,
                            })
                        }
                    >
                        <SelectTrigger
                            id={id('business')}
                            className={cn(
                                'h-9 min-w-40',
                                wide,
                                filters.business &&
                                    'border-primary/40 bg-primary/[0.06]',
                            )}
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>
                                {t('All businesses')}
                            </SelectItem>
                            {businesses.map((business) => (
                                <SelectItem
                                    key={business.id}
                                    value={String(business.id)}
                                >
                                    {business.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>,
                )}

            {field(
                'product',
                t('Product'),
                <Select
                    value={filters.product ?? ALL}
                    onValueChange={(value) =>
                        apply({ product: value === ALL ? null : value })
                    }
                >
                    <SelectTrigger
                        id={id('product')}
                        className={cn(
                            'h-9 max-w-56 min-w-40',
                            wide,
                            stacked && 'max-w-none',
                            filters.product &&
                                'border-primary/40 bg-primary/[0.06]',
                        )}
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>{t('All products')}</SelectItem>
                        <SelectItem value={GENERAL}>
                            {t('Brand content')}
                        </SelectItem>
                        {filters.business || businesses.length <= 1
                            ? shownProducts.map((product) => (
                                  <SelectItem
                                      key={product.id}
                                      value={String(product.id)}
                                  >
                                      {product.name}
                                  </SelectItem>
                              ))
                            : businesses.map((business) => {
                                  const own = products.filter(
                                      (p) => p.business_id === business.id,
                                  );

                                  return own.length === 0 ? null : (
                                      <SelectGroup key={business.id}>
                                          <SelectLabel>
                                              {business.name}
                                          </SelectLabel>
                                          {own.map((product) => (
                                              <SelectItem
                                                  key={product.id}
                                                  value={String(product.id)}
                                              >
                                                  {product.name}
                                              </SelectItem>
                                          ))}
                                      </SelectGroup>
                                  );
                              })}
                    </SelectContent>
                </Select>,
            )}

            {field(
                'type',
                t('Type'),
                <ToggleGroup
                    id={id('type')}
                    type="single"
                    variant="outline"
                    value={filters.type ?? ALL}
                    onValueChange={(value) =>
                        value &&
                        apply({
                            type:
                                value === ALL
                                    ? null
                                    : (value as 'video' | 'image'),
                        })
                    }
                    className={cn(stacked && 'w-full')}
                >
                    <ToggleGroupItem
                        value={ALL}
                        className={cn('h-9 px-3', stacked && 'flex-1')}
                    >
                        {t('All')}
                    </ToggleGroupItem>
                    <ToggleGroupItem
                        value="video"
                        className={cn('h-9 px-3', stacked && 'flex-1')}
                    >
                        <Film />
                        {t('Videos')}
                    </ToggleGroupItem>
                    <ToggleGroupItem
                        value="image"
                        className={cn('h-9 px-3', stacked && 'flex-1')}
                    >
                        <ImageIcon />
                        {t('Images')}
                    </ToggleGroupItem>
                </ToggleGroup>,
            )}

            {field(
                'by',
                t('Uploaded by'),
                <Select
                    value={filters.by ? String(filters.by) : ALL}
                    onValueChange={(value) =>
                        apply({ by: value === ALL ? null : Number(value) })
                    }
                >
                    <SelectTrigger
                        id={id('by')}
                        className={cn(
                            'h-9 min-w-36',
                            wide,
                            filters.by && 'border-primary/40 bg-primary/[0.06]',
                        )}
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>{t('Anyone')}</SelectItem>
                        {uploaders.map((person) => (
                            <SelectItem
                                key={person.id}
                                value={String(person.id)}
                            >
                                {person.name}
                                {ROLE_LABEL[person.role] && (
                                    <span className="text-muted-foreground">
                                        · {t(ROLE_LABEL[person.role])}
                                    </span>
                                )}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>,
            )}

            {field(
                'status',
                t('Status'),
                <Select
                    value={filters.status ?? ALL}
                    onValueChange={(value) =>
                        apply({
                            status:
                                value === ALL
                                    ? null
                                    : (value as ContentFilters['status']),
                        })
                    }
                >
                    <SelectTrigger
                        id={id('status')}
                        className={cn(
                            'h-9 min-w-36',
                            wide,
                            filters.status &&
                                'border-primary/40 bg-primary/[0.06]',
                        )}
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>{t('Any status')}</SelectItem>
                        {STATUSES.map((status) => (
                            <SelectItem key={status} value={status}>
                                <span
                                    className={cn(
                                        'size-1.5 rounded-full',
                                        STATUS_META[status].dot,
                                    )}
                                />
                                {t(STATUS_META[status].label)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>,
            )}

            {field(
                'date',
                t('Upload date'),
                <DateFilter
                    id={id('date')}
                    from={filters.from}
                    to={filters.to}
                    className={wide}
                    onChange={(from, to) => apply({ from, to })}
                />,
            )}
        </>
    );
}

function DateFilter({
    id,
    from,
    to,
    onChange,
    className,
}: {
    id: string;
    from: string | null;
    to: string | null;
    onChange: (from: string | null, to: string | null) => void;
    className?: string;
}) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const today = new Date();
    const daysAgo = (days: number) => {
        const date = new Date();
        date.setDate(date.getDate() - days);

        return ymd(date);
    };

    const presets: { label: string; from: string }[] = [
        { label: 'Today', from: ymd(today) },
        { label: 'Last 7 days', from: daysAgo(6) },
        { label: 'Last 30 days', from: daysAgo(29) },
    ];

    const label = from && to ? formatDateRange(from, to) : t('Any date');

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    variant="outline"
                    className={cn(
                        'h-9 min-w-40 justify-start font-normal',
                        !from && 'text-muted-foreground',
                        from &&
                            'border-primary/40 bg-primary/[0.06] text-foreground',
                        className,
                    )}
                >
                    <CalendarIcon />
                    {label}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <div className="flex flex-wrap gap-1.5 border-b border-border p-2.5">
                    {presets.map((preset) => (
                        <Button
                            key={preset.label}
                            variant={
                                from === preset.from && to === ymd(today)
                                    ? 'default'
                                    : 'outline'
                            }
                            size="sm"
                            onClick={() => {
                                onChange(preset.from, ymd(today));
                                setOpen(false);
                            }}
                        >
                            {t(preset.label)}
                        </Button>
                    ))}
                    {from && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                onChange(null, null);
                                setOpen(false);
                            }}
                        >
                            {t('Any date')}
                        </Button>
                    )}
                </div>
                <Calendar
                    mode="range"
                    defaultMonth={fromYmd(from)}
                    selected={
                        from
                            ? { from: fromYmd(from), to: fromYmd(to) }
                            : undefined
                    }
                    disabled={{ after: today }}
                    onSelect={(range) => {
                        if (!range?.from) {
                            return;
                        }

                        onChange(ymd(range.from), ymd(range.to ?? range.from));
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}
