import { Check } from 'lucide-react';
import {
    CATEGORIES,
    CATEGORY_LABEL,
    SECTION_HINT_SHORT,
    SECTION_META,
    SECTIONS,
    STATUS_META,
    STATUSES,
} from '@/components/content/meta';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import type {
    ContentBusiness,
    ContentCategory,
    ContentProduct,
    ContentSection,
    ContentStatus,
} from '@/types/content';

/** Select value for "no product": brand content of the business. */
export const GENERAL = 'general';

export function FieldError({ message }: { message?: string | null }) {
    if (!message) {
        return null;
    }

    return (
        <p role="alert" className="text-xs font-medium text-destructive">
            {message}
        </p>
    );
}

/** Raw / For ads / For social media: one or several. */
export function SectionPicker({
    value,
    onChange,
    invalid,
}: {
    value: ContentSection[];
    onChange: (value: ContentSection[]) => void;
    invalid?: boolean;
}) {
    const { t } = useTranslation();

    return (
        <div
            role="group"
            aria-label={t('Sections')}
            className="grid gap-2 sm:grid-cols-3"
        >
            {SECTIONS.map((section) => {
                const meta = SECTION_META[section];
                const Icon = meta.icon;
                const on = value.includes(section);

                return (
                    <button
                        key={section}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() =>
                            onChange(
                                on
                                    ? value.filter((s) => s !== section)
                                    : SECTIONS.filter(
                                          (s) =>
                                              s === section ||
                                              value.includes(s),
                                      ),
                            )
                        }
                        className={cn(
                            'flex items-start gap-2.5 rounded-lg border bg-card p-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                            on
                                ? 'border-primary bg-primary/[0.06] ring-1 ring-primary'
                                : 'border-border hover:bg-muted/60',
                            invalid && !on && 'border-destructive/60',
                        )}
                    >
                        <span
                            className={cn(
                                'flex size-8 flex-none items-center justify-center rounded-md',
                                meta.tile,
                            )}
                        >
                            <Icon className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">
                                {t(meta.label)}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                {t(SECTION_HINT_SHORT[section])}
                            </span>
                        </span>
                        <span
                            className={cn(
                                'mt-0.5 flex size-4.5 flex-none items-center justify-center rounded-[5px] border',
                                on
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-input',
                            )}
                            aria-hidden
                        >
                            {on && <Check className="size-3" strokeWidth={3} />}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

export function BusinessField({
    id,
    businesses,
    value,
    onChange,
    error,
}: {
    id: string;
    businesses: ContentBusiness[];
    value: number | null;
    onChange: (value: number) => void;
    error?: string | null;
}) {
    const { t } = useTranslation();

    return (
        <div className="grid gap-1.5">
            <Label htmlFor={id}>
                {t('Business')} <span className="text-destructive">*</span>
            </Label>
            <Select
                value={value ? String(value) : undefined}
                onValueChange={(next) => onChange(Number(next))}
            >
                <SelectTrigger
                    id={id}
                    className="w-full"
                    aria-invalid={error ? true : undefined}
                >
                    <SelectValue placeholder={t('Choose a business')} />
                </SelectTrigger>
                <SelectContent>
                    {businesses.map((business) => (
                        <SelectItem
                            key={business.id}
                            value={String(business.id)}
                        >
                            {business.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <FieldError message={error} />
        </div>
    );
}

export function ProductField({
    id,
    products,
    businessId,
    value,
    onChange,
    error,
}: {
    id: string;
    products: ContentProduct[];
    businessId: number | null;
    /** A product id, or GENERAL. */
    value: string;
    onChange: (value: string) => void;
    error?: string | null;
}) {
    const { t } = useTranslation();
    const own = products.filter(
        (product) => product.business_id === businessId,
    );

    return (
        <div className="grid gap-1.5">
            <Label htmlFor={id}>
                {t('Product')}{' '}
                <span className="font-normal text-muted-foreground">
                    · {t('optional')}
                </span>
            </Label>
            <Select
                value={businessId ? value : undefined}
                onValueChange={onChange}
                disabled={!businessId}
            >
                <SelectTrigger id={id} className="w-full">
                    <SelectValue placeholder={t('Choose a business first')} />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={GENERAL}>
                        {t('Brand content')}
                    </SelectItem>
                    {own.map((product) => (
                        <SelectItem key={product.id} value={String(product.id)}>
                            {product.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <FieldError message={error} />
        </div>
    );
}

export function CategoryField({
    id,
    value,
    onChange,
}: {
    id: string;
    value: ContentCategory;
    onChange: (value: ContentCategory) => void;
}) {
    const { t } = useTranslation();

    return (
        <div className="grid gap-1.5">
            <Label htmlFor={id}>{t('Category')}</Label>
            <Select
                value={value}
                onValueChange={(next) => onChange(next as ContentCategory)}
            >
                <SelectTrigger id={id} className="w-full">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {CATEGORIES.map((category) => (
                        <SelectItem key={category} value={category}>
                            {t(CATEGORY_LABEL[category])}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export function StatusField({
    id,
    value,
    onChange,
}: {
    id: string;
    value: ContentStatus;
    onChange: (value: ContentStatus) => void;
}) {
    const { t } = useTranslation();

    return (
        <div className="grid gap-1.5">
            <Label htmlFor={id}>{t('Status')}</Label>
            <Select
                value={value}
                onValueChange={(next) => onChange(next as ContentStatus)}
            >
                <SelectTrigger id={id} className="w-full">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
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
            </Select>
        </div>
    );
}
