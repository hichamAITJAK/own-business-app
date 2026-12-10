<?php

namespace App\Enums;

/** Where a Content library item is in its life. */
enum ContentStatus: string
{
    case NEW = 'new';
    case IN_USE = 'in_use';
    case READY = 'ready';
    case TO_PUBLISH = 'to_publish';
    case PUBLISHED = 'published';
    case ARCHIVED = 'archived';
}
