import type { Errors } from '@inertiajs/core';
import { router } from '@inertiajs/react';
import {
    Banknote,
    CircleCheck,
    Loader2,
    PackageCheck,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { LedgerTable, ledgerMoney } from '@/components/manager/ledger-table';
import type { LedgerEntry } from '@/components/manager/ledger-table';
import { StatFigure } from '@/components/stat-figure';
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
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/hooks/use-translation';
import type { AccountManagerSummary } from '@/pages/super-admin/account-managers/index';
import { PAYMENT_MODE_LABELS } from '@/pages/super-admin/account-managers/index';
import { managerRoutes } from '@/pages/super-admin/account-managers/kind';
import type { ManagerKind } from '@/pages/super-admin/account-managers/kind';

export type ManagerLedger = {
    owed: number;
    paid: number;
    entries: LedgerEntry[];
};

/**
 * What the platform owes this manager, with the two ways to settle it:
 * pay out everything owed, or record a salary paid. Then every line behind
 * it, across the whole page width.
 */
export function ManagerPaySection({
    kind,
    manager,
    ledger,
}: {
    kind: ManagerKind;
    manager: Omit<AccountManagerSummary, 'owed'>;
    ledger: ManagerLedger;
}) {
    const { t } = useTranslation();
    const { payout, salary: recordSalary } = managerRoutes(kind);
    const [confirming, setConfirming] = useState(false);
    const [paying, setPaying] = useState(false);
    const [salaryAmount, setSalaryAmount] = useState('');
    const [salaryNote, setSalaryNote] = useState('');
    const [salaryErrors, setSalaryErrors] = useState<Errors>({});
    const [recording, setRecording] = useState(false);

    const delivered = ledger.entries.filter(
        (entry) => entry.type === 'commission',
    ).length;

    const payOut = () => {
        setPaying(true);
        router.post(
            payout(manager.id).url,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setPaying(false);
                    setConfirming(false);
                },
            },
        );
    };

    const submitSalary = (event: React.FormEvent) => {
        event.preventDefault();
        setRecording(true);
        setSalaryErrors({});
        router.post(
            recordSalary(manager.id).url,
            { amount: salaryAmount, note: salaryNote || null },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSalaryAmount('');
                    setSalaryNote('');
                },
                onError: (formErrors) => setSalaryErrors(formErrors),
                onFinish: () => setRecording(false),
            },
        );
    };

    return (
        <section className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatFigure
                    label={t('Owed to him')}
                    caption={t('Not paid yet, all his businesses')}
                    value={ledgerMoney(ledger.owed)}
                    unit="MAD"
                    icon={Wallet}
                    tone={ledger.owed > 0 ? 'destructive' : undefined}
                    action={
                        <Button
                            type="button"
                            size="sm"
                            disabled={ledger.owed <= 0 || paying}
                            onClick={() => setConfirming(true)}
                        >
                            {t('Mark as paid')}
                        </Button>
                    }
                />
                <StatFigure
                    label={t('Already paid')}
                    caption={t('Sent to him so far')}
                    value={ledgerMoney(ledger.paid)}
                    unit="MAD"
                    icon={CircleCheck}
                    tone={ledger.paid > 0 ? 'success' : undefined}
                />
                <StatFigure
                    label={t('Delivered orders')}
                    caption={t('That earned him a commission')}
                    value={String(delivered)}
                    icon={PackageCheck}
                />
                <StatFigure
                    label={t('Paid by')}
                    caption={
                        manager.salary_amount !== null
                            ? `${ledgerMoney(Number(manager.salary_amount))} MAD · ${t(
                                  manager.salary_period === 'weekly'
                                      ? 'per week'
                                      : 'per month',
                              )}`
                            : t(':count businesses', {
                                  count: manager.businesses.length,
                              })
                    }
                    value={
                        manager.payment_mode
                            ? t(PAYMENT_MODE_LABELS[manager.payment_mode])
                            : '—'
                    }
                    mono={false}
                    icon={Banknote}
                />
            </div>

            <form
                onSubmit={submitSalary}
                className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 shadow-xs"
            >
                <div className="mr-auto flex min-w-56 items-center gap-3 self-center">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                        <Banknote className="size-[18px]" />
                    </span>
                    <div>
                        <p className="text-sm font-medium">
                            {t('Record a salary paid')}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {t('It is added to his lines as already paid.')}
                        </p>
                    </div>
                </div>
                <Field className="w-40">
                    <Label htmlFor="am-salary-paid">
                        {t('Salary paid (MAD)')}
                    </Label>
                    <Input
                        id="am-salary-paid"
                        inputMode="decimal"
                        value={salaryAmount}
                        onChange={(event) =>
                            setSalaryAmount(
                                event.target.value.replace(',', '.'),
                            )
                        }
                        required
                        placeholder="0.00"
                        className="h-9 font-mono tabular-nums"
                    />
                </Field>
                <Field className="w-full sm:w-72">
                    <Label htmlFor="am-salary-note">{t('Note')}</Label>
                    <Input
                        id="am-salary-note"
                        value={salaryNote}
                        maxLength={255}
                        onChange={(event) => setSalaryNote(event.target.value)}
                        placeholder={t('e.g. December salary')}
                        className="h-9"
                    />
                </Field>
                <Button
                    type="submit"
                    variant="outline"
                    className="h-9"
                    disabled={recording}
                >
                    {recording && <Loader2 className="animate-spin" />}
                    {t('Record salary')}
                </Button>
                {salaryErrors.amount && (
                    <div className="basis-full">
                        <InputError message={salaryErrors.amount} />
                    </div>
                )}
            </form>

            <LedgerTable entries={ledger.entries} />

            <AlertDialog open={confirming} onOpenChange={setConfirming}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('Mark :amount MAD as paid?', {
                                amount: ledgerMoney(ledger.owed),
                            })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                'Every line not paid yet is marked as paid today. This cannot be undone here, so do it once the money has really been sent.',
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('Not yet')}</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={paying}
                            onClick={(event) => {
                                event.preventDefault();
                                payOut();
                            }}
                        >
                            {paying && <Loader2 className="animate-spin" />}
                            {t('Mark as paid')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    );
}
