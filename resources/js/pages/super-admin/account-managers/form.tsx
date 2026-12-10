import { Form, Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    IdCard,
    Plus,
    Trash2,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { AvatarPanel } from '@/components/agent-form/avatar-panel';
import { ChoiceCard } from '@/components/agent-form/choice-card';
import { FormActionBar } from '@/components/agent-form/form-action-bar';
import {
    FormSection,
    SectionBadge,
} from '@/components/agent-form/form-section';
import { IdentityFields } from '@/components/agent-form/identity-fields';
import { SalaryFields } from '@/components/agent-form/salary-fields';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/hooks/use-translation';
import SuperAdminLayout from '@/layouts/super-admin/layout';
import { cn } from '@/lib/utils';
import type { CommissionPaymentMode, SalaryPeriod } from '@/types';
import { MANAGER_WORDS, managerRoutes } from './kind';
import type { ManagerKind } from './kind';
import type { AccountManagerSummary } from './index';
import { PAYMENT_MODE_LABELS } from './index';

type Manager = Omit<AccountManagerSummary, 'owed'> & { phone: string | null };

type BusinessRow = { key: string; business_id: string; commission: string };

let rowSeed = 0;
const newRow = (business_id = '', commission = ''): BusinessRow => ({
    key: `row-${rowSeed++}`,
    business_id,
    commission,
});

/**
 * Create or edit an account manager, in the same form a business's Team
 * page uses for its agents: who he is, how he is paid, and the businesses
 * he holds with what he earns on each delivered order. On an existing
 * manager the page also settles what is owed to him.
 */
export default function SuperAdminAccountManagerForm({
    manager,
    businesses,
    avatarOptions = [],
    kind = 'account',
}: {
    kind?: ManagerKind;
    manager: Manager | null;
    /** Businesses nobody holds yet, plus this manager's own. */
    businesses: { id: number; name: string }[];
    avatarOptions?: string[];
}) {
    const { t } = useTranslation();
    const { index, store, update, commissions } = managerRoutes(kind);
    const words = MANAGER_WORDS[kind];
    const editing = manager !== null;
    const formProps = editing ? update.form(manager.id) : store.form();

    const [paymentMode, setPaymentMode] = useState<CommissionPaymentMode>(
        manager?.payment_mode ?? 'commission',
    );
    const [salaryAmount, setSalaryAmount] = useState(
        manager?.salary_amount ?? '',
    );
    const [salaryPeriod, setSalaryPeriod] = useState<SalaryPeriod>(
        manager?.salary_period ?? 'monthly',
    );
    const [rows, setRows] = useState<BusinessRow[]>(() =>
        manager && manager.businesses.length > 0
            ? manager.businesses.map((business) =>
                  newRow(
                      String(business.business_id),
                      business.commission ?? '',
                  ),
              )
            : [newRow()],
    );

    const setRow = (key: string, changes: Partial<BusinessRow>) =>
        setRows((current) =>
            current.map((row) =>
                row.key === key ? { ...row, ...changes } : row,
            ),
        );

    const paysSalary = paymentMode !== 'commission';
    const paysCommission = paymentMode !== 'salary';
    const chosen = new Set(rows.map((row) => row.business_id));
    const canAddRow = rows.length < businesses.length;
    const backToList = () => router.get(index());

    return (
        <SuperAdminLayout fullWidth={editing}>
            <Head title={editing ? manager.name : t(words.add)} />

            <div className="space-y-8">
                <div className="space-y-4">
                    <Link
                        href={index()}
                        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {t(words.back)}
                    </Link>

                    <div className="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-3">
                            <Heading
                                className="mb-0"
                                title={
                                    editing
                                        ? t('Edit :name', {
                                              name: manager.name,
                                          })
                                        : t(words.add)
                                }
                                description={t(words.formDescription)}
                            />
                            <Badge
                                variant="outline"
                                className="mt-1 self-start"
                            >
                                {t(words.one)}
                            </Badge>
                        </div>
                        {editing && (
                            <Button variant="outline" asChild>
                                <Link href={commissions(manager.id)}>
                                    <Wallet />
                                    {t('Show commissions')}
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>

                <Form
                    {...formProps}
                    options={{ preserveScroll: true }}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {({ processing, errors }) => (
                        <>
                            <input
                                type="hidden"
                                name="payment_mode"
                                value={paymentMode}
                            />
                            {paysSalary && (
                                <input
                                    type="hidden"
                                    name="salary_period"
                                    value={salaryPeriod}
                                />
                            )}

                            <div className="space-y-6">
                                <FormSection
                                    icon={IdCard}
                                    title={t('General & Profile')}
                                    description={t(
                                        'Identity, contact information, and account credentials.',
                                    )}
                                >
                                    <div className="grid gap-6 rounded-md border p-5 md:grid-cols-[16rem_1fr]">
                                        <AvatarPanel
                                            avatarUrl={manager?.avatar}
                                            avatarOptions={avatarOptions}
                                        />
                                        <div className="md:border-l md:pl-6">
                                            <IdentityFields
                                                user={manager}
                                                isEditing={editing}
                                                errors={errors}
                                            />
                                        </div>
                                    </div>
                                </FormSection>

                                <FormSection
                                    icon={Wallet}
                                    title={t('Compensation Structure')}
                                    description={t(
                                        'A salary, a commission on each delivered order, or both.',
                                    )}
                                    badge={
                                        <SectionBadge>
                                            {t(
                                                PAYMENT_MODE_LABELS[
                                                    paymentMode
                                                ],
                                            )}
                                        </SectionBadge>
                                    }
                                >
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                        <ChoiceCard
                                            selected={paymentMode === 'salary'}
                                            onSelect={() =>
                                                setPaymentMode('salary')
                                            }
                                            title={t('Fixed Salary')}
                                            description={t(
                                                'Fixed periodic compensation, whatever his businesses deliver.',
                                            )}
                                        />
                                        <ChoiceCard
                                            selected={
                                                paymentMode === 'commission'
                                            }
                                            onSelect={() =>
                                                setPaymentMode('commission')
                                            }
                                            title={t('Per-Order Commission')}
                                            description={t(
                                                'A fixed amount for every order his businesses deliver, set per business below.',
                                            )}
                                        />
                                        <ChoiceCard
                                            selected={
                                                paymentMode ===
                                                'salary_and_commission'
                                            }
                                            onSelect={() =>
                                                setPaymentMode(
                                                    'salary_and_commission',
                                                )
                                            }
                                            title={t('Salary + Commission')}
                                            description={t(
                                                'A fixed salary, plus a commission for every order on top of it.',
                                            )}
                                        />
                                    </div>
                                    <InputError message={errors.payment_mode} />

                                    {paysSalary && (
                                        <div className="border-t pt-4">
                                            <SalaryFields
                                                amount={salaryAmount}
                                                onAmountChange={setSalaryAmount}
                                                period={salaryPeriod}
                                                onPeriodChange={setSalaryPeriod}
                                                errors={errors}
                                            />
                                        </div>
                                    )}
                                </FormSection>

                                <FormSection
                                    icon={Building2}
                                    title={t('Businesses')}
                                    description={
                                        paysCommission
                                            ? t(words.businessesPaid)
                                            : t(words.businesses)
                                    }
                                    badge={
                                        <SectionBadge>
                                            {t(':count businesses', {
                                                count: rows.filter(
                                                    (row) =>
                                                        row.business_id !== '',
                                                ).length,
                                            })}
                                        </SectionBadge>
                                    }
                                >
                                    {businesses.length === 0 ? (
                                        <p className="rounded-md border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                                            {t(words.allTaken)}
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {rows.map((row, position) => (
                                                <div
                                                    key={row.key}
                                                    className="flex flex-wrap items-end gap-3"
                                                >
                                                    <div className="grid min-w-0 flex-[1_1_220px] gap-1.5">
                                                        <Label
                                                            htmlFor={`${row.key}-business`}
                                                            className={cn(
                                                                'text-sm font-semibold',
                                                                position > 0 &&
                                                                    'sr-only',
                                                            )}
                                                        >
                                                            {t('Business')}
                                                        </Label>
                                                        <Select
                                                            name={`businesses[${position}][business_id]`}
                                                            value={
                                                                row.business_id
                                                            }
                                                            onValueChange={(
                                                                value,
                                                            ) =>
                                                                setRow(
                                                                    row.key,
                                                                    {
                                                                        business_id:
                                                                            value,
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            <SelectTrigger
                                                                id={`${row.key}-business`}
                                                                className="h-10 w-full"
                                                            >
                                                                <SelectValue
                                                                    placeholder={t(
                                                                        'Choose a business',
                                                                    )}
                                                                />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {businesses
                                                                    .filter(
                                                                        (
                                                                            business,
                                                                        ) =>
                                                                            String(
                                                                                business.id,
                                                                            ) ===
                                                                                row.business_id ||
                                                                            !chosen.has(
                                                                                String(
                                                                                    business.id,
                                                                                ),
                                                                            ),
                                                                    )
                                                                    .map(
                                                                        (
                                                                            business,
                                                                        ) => (
                                                                            <SelectItem
                                                                                key={
                                                                                    business.id
                                                                                }
                                                                                value={String(
                                                                                    business.id,
                                                                                )}
                                                                            >
                                                                                {
                                                                                    business.name
                                                                                }
                                                                            </SelectItem>
                                                                        ),
                                                                    )}
                                                            </SelectContent>
                                                        </Select>
                                                        <InputError
                                                            message={
                                                                errors[
                                                                    `businesses.${position}.business_id`
                                                                ]
                                                            }
                                                        />
                                                    </div>
                                                    {paysCommission && (
                                                        <div className="grid w-[200px] flex-none gap-1.5">
                                                            <Label
                                                                htmlFor={`${row.key}-commission`}
                                                                className={cn(
                                                                    'text-sm font-semibold',
                                                                    position >
                                                                        0 &&
                                                                        'sr-only',
                                                                )}
                                                            >
                                                                {t(
                                                                    'Per delivered order',
                                                                )}
                                                            </Label>
                                                            <InputGroup>
                                                                <InputGroupInput
                                                                    id={`${row.key}-commission`}
                                                                    name={`businesses[${position}][commission]`}
                                                                    type="number"
                                                                    step="0.01"
                                                                    min="0"
                                                                    value={
                                                                        row.commission
                                                                    }
                                                                    onChange={(
                                                                        event,
                                                                    ) =>
                                                                        setRow(
                                                                            row.key,
                                                                            {
                                                                                commission:
                                                                                    event
                                                                                        .target
                                                                                        .value,
                                                                            },
                                                                        )
                                                                    }
                                                                    placeholder="0.00"
                                                                />
                                                                <InputGroupAddon align="inline-end">
                                                                    MAD
                                                                </InputGroupAddon>
                                                            </InputGroup>
                                                            <InputError
                                                                message={
                                                                    errors[
                                                                        `businesses.${position}.commission`
                                                                    ]
                                                                }
                                                            />
                                                        </div>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="size-10 flex-none text-muted-foreground"
                                                        aria-label={t(
                                                            'Remove business',
                                                        )}
                                                        onClick={() =>
                                                            setRows((current) =>
                                                                current.filter(
                                                                    (other) =>
                                                                        other.key !==
                                                                        row.key,
                                                                ),
                                                            )
                                                        }
                                                    >
                                                        <Trash2 />
                                                    </Button>
                                                </div>
                                            ))}

                                            <InputError
                                                message={errors.businesses}
                                            />

                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={!canAddRow}
                                                onClick={() =>
                                                    setRows((current) => [
                                                        ...current,
                                                        newRow(),
                                                    ])
                                                }
                                            >
                                                <Plus />
                                                {t('Add business')}
                                            </Button>
                                        </div>
                                    )}
                                </FormSection>
                            </div>

                            <FormActionBar
                                processing={processing}
                                isEditing={editing}
                                createLabel={t(words.create)}
                                onCancel={backToList}
                            />
                        </>
                    )}
                </Form>
            </div>
        </SuperAdminLayout>
    );
}
