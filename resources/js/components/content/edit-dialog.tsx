import { router } from '@inertiajs/react';
import { Check, Info } from 'lucide-react';
import { useState } from 'react';
import { ContentMedia } from '@/components/content/content-card';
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
    BusinessChip,
    ProductChip,
    SectionChip,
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
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useTranslation } from '@/hooks/use-translation';
import { status as statusRoute, update } from '@/routes/content';
import type {
    ContentBusiness,
    ContentCategory,
    ContentItem,
    ContentProduct,
    ContentSection,
    ContentStatus,
} from '@/types/content';

const RELOAD = ['items', 'counts'];

/**
 * Every detail of an item one may edit (his own upload, or any for the
 * super admin), or only its status (an item of a section his role runs).
 * The parent remounts it per item (key), so the form starts from it.
 */
export function EditDialog({
    item,
    onClose,
    businesses,
    products,
}: {
    item: ContentItem | null;
    onClose: () => void;
    businesses: ContentBusiness[];
    products: ContentProduct[];
}) {
    const { t } = useTranslation();
    const full = item?.can.edit ?? false;

    const [name, setName] = useState(item?.name ?? '');
    const [sections, setSections] = useState<ContentSection[]>(
        item?.sections ?? [],
    );
    const [business, setBusiness] = useState<number | null>(
        item?.business?.id ?? null,
    );
    const [product, setProduct] = useState<string>(
        item?.product ? String(item.product.id) : GENERAL,
    );
    const [category, setCategory] = useState<ContentCategory>(
        item?.category ?? 'brand',
    );
    const [status, setStatus] = useState<ContentStatus>(item?.status ?? 'new');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    // Businesses the person cannot pick still show for the item's own.
    const businessOptions =
        item?.business && !businesses.some((b) => b.id === item.business?.id)
            ? [...businesses, item.business]
            : businesses;

    const save = () => {
        if (!item) {
            return;
        }

        const options = {
            preserveScroll: true,
            preserveState: true,
            only: RELOAD,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
            onSuccess: onClose,
            onError: (errs: Record<string, string>) => setErrors(errs),
        };

        if (!full) {
            router.put(statusRoute(item.id).url, { status }, options);

            return;
        }

        if (sections.length === 0) {
            setErrors({ sections: t('Choose at least one section.') });

            return;
        }

        router.put(
            update(item.id).url,
            {
                name: name.trim() || item.name,
                business_id: business,
                product_id: product === GENERAL ? null : Number(product),
                sections,
                category,
                status,
            },
            options,
        );
    };

    return (
        <Dialog
            open={item !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="flex max-h-[min(92dvh,860px)] flex-col gap-0 p-0 sm:max-w-[620px]">
                <DialogHeader className="border-b border-border px-5 py-4">
                    <DialogTitle className="text-lg">
                        {full ? t('Edit details') : t('Change status')}
                    </DialogTitle>
                    <DialogDescription dir="auto" className="truncate">
                        {item?.name}
                    </DialogDescription>
                </DialogHeader>

                {item && (
                    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-muted/30 px-5 py-5">
                        {full ? (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="content-edit-name">
                                        {t('Name')}
                                    </Label>
                                    <Input
                                        id="content-edit-name"
                                        value={name}
                                        dir="auto"
                                        maxLength={160}
                                        onChange={(event) =>
                                            setName(event.target.value)
                                        }
                                    />
                                    <FieldError message={errors.name} />
                                </div>

                                <div className="grid gap-1.5">
                                    <span className="text-sm font-medium">
                                        {t('Sections')}
                                    </span>
                                    <SectionPicker
                                        value={sections}
                                        onChange={setSections}
                                        invalid={Boolean(errors.sections)}
                                    />
                                    <FieldError message={errors.sections} />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <BusinessField
                                        id="content-edit-business"
                                        businesses={businessOptions}
                                        value={business}
                                        onChange={(next) => {
                                            setBusiness(next);
                                            setProduct(GENERAL);
                                        }}
                                        error={errors.business_id}
                                    />
                                    <ProductField
                                        id="content-edit-product"
                                        products={products}
                                        businessId={business}
                                        value={product}
                                        onChange={setProduct}
                                        error={errors.product_id}
                                    />
                                    <CategoryField
                                        id="content-edit-category"
                                        value={category}
                                        onChange={setCategory}
                                    />
                                    <StatusField
                                        id="content-edit-status"
                                        value={status}
                                        onChange={setStatus}
                                    />
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5">
                                    <span className="h-[70px] w-14 flex-none overflow-hidden rounded-md bg-muted">
                                        <ContentMedia item={item} />
                                    </span>
                                    <div className="flex min-w-0 flex-col gap-1.5">
                                        <div className="flex flex-wrap gap-1.5">
                                            <BusinessChip
                                                business={item.business}
                                            />
                                            <ProductChip
                                                product={item.product}
                                            />
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {item.sections.map((section) => (
                                                <SectionChip
                                                    key={section}
                                                    section={section}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <StatusField
                                    id="content-edit-status-only"
                                    value={status}
                                    onChange={setStatus}
                                />
                                <p className="flex gap-2 rounded-lg border border-primary/15 bg-primary/[0.05] px-3 py-2.5 text-xs leading-relaxed text-foreground/85">
                                    <Info className="mt-px size-4 flex-none text-primary dark:text-[#EEC5E0]" />
                                    {t(
                                        'You can change the status of this content. Its other details are changed by the super admin or by who uploaded it.',
                                    )}
                                </p>
                            </>
                        )}
                    </div>
                )}

                <DialogFooter className="m-0 rounded-b-xl border-t border-border bg-card px-5 py-3.5">
                    <Button
                        variant="outline"
                        size="lg"
                        disabled={saving}
                        onClick={onClose}
                    >
                        {t('Cancel')}
                    </Button>
                    <Button size="lg" disabled={saving} onClick={save}>
                        {saving ? <Spinner /> : <Check />}
                        {t('Save')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
