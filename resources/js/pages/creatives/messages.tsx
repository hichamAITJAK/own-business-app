import { MessagesBoard } from '@/components/messages/messages-board';
import type { MessagesBoardProps } from '@/components/messages/messages-board';
import { index as creativesIndex, messages } from '@/routes/creatives';

/** A creatives editor's messages: his conversations with the super admin. */
export default function CreativesMessages(props: MessagesBoardProps) {
    return <MessagesBoard {...props} />;
}

CreativesMessages.layout = {
    breadcrumbs: [
        { title: 'Creatives', href: creativesIndex() },
        { title: 'Messages', href: messages() },
    ],
};
