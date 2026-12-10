import { Head } from '@inertiajs/react';
import { ContentLibrary } from '@/components/content/content-library';
import { useTranslation } from '@/hooks/use-translation';
import AppLayout from '@/layouts/app-layout';
import ManagerLayout from '@/layouts/manager/layout';
import SuperAdminLayout from '@/layouts/super-admin/layout';
import { content as editorContent } from '@/routes/creatives';
import type { ContentLibraryProps } from '@/types/content';

/**
 * The shared Content library. One page for three people, each in his own
 * shell: the super admin's panel, the account manager's, and the
 * creatives editor's app menu.
 */
export default function ContentIndex(props: ContentLibraryProps) {
    const { t } = useTranslation();
    const page = (
        <>
            <Head title={t('Content')} />
            <ContentLibrary {...props} />
        </>
    );

    if (props.scope === 'admin') {
        return <SuperAdminLayout fullWidth>{page}</SuperAdminLayout>;
    }

    if (props.scope === 'manager') {
        return <ManagerLayout fullWidth>{page}</ManagerLayout>;
    }

    return (
        <AppLayout breadcrumbs={[{ title: 'Content', href: editorContent() }]}>
            <div className="p-4 md:p-6">{page}</div>
        </AppLayout>
    );
}
