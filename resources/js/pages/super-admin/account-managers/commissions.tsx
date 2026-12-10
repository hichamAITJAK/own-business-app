import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Pencil } from 'lucide-react';
import Heading from '@/components/heading';
import { ManagerPaySection } from '@/components/manager/manager-pay-section';
import type { ManagerLedger } from '@/components/manager/manager-pay-section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import SuperAdminLayout from '@/layouts/super-admin/layout';
import { MANAGER_WORDS, managerRoutes } from './kind';
import type { ManagerKind } from './kind';
import type { AccountManagerSummary } from './index';

/**
 * What the platform owes one account (or fulfilment) manager, what it
 * already paid him, and every line behind it.
 */
export default function SuperAdminAccountManagerCommissions({
    manager,
    ledger,
    kind = 'account',
}: {
    kind?: ManagerKind;
    manager: Omit<AccountManagerSummary, 'owed'>;
    ledger: ManagerLedger;
}) {
    const { t } = useTranslation();
    const { index, edit } = managerRoutes(kind);
    const words = MANAGER_WORDS[kind];

    return (
        <SuperAdminLayout fullWidth>
            <Head title={t('Commissions of :name', { name: manager.name })} />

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
                                title={t('Commissions of :name', {
                                    name: manager.name,
                                })}
                                description={t(
                                    'What he earned on delivered orders, his salaries and what you already paid him.',
                                )}
                            />
                            <Badge
                                variant="outline"
                                className="mt-1 self-start"
                            >
                                {t(words.one)}
                            </Badge>
                        </div>
                        <Button variant="outline" asChild>
                            <Link href={edit(manager.id)}>
                                <Pencil />
                                {t('Edit')}
                            </Link>
                        </Button>
                    </div>
                </div>

                <ManagerPaySection
                    kind={kind}
                    manager={manager}
                    ledger={ledger}
                />
            </div>
        </SuperAdminLayout>
    );
}
