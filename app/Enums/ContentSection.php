<?php

namespace App\Enums;

/**
 * The three shelves of the Content library. One item can sit on several
 * (an ad video that also goes on social media): each is its own boolean
 * column on `content_items`, so filters stay plain where clauses.
 */
enum ContentSection: string
{
    case RAW = 'raw';
    case ADS = 'ads';
    case SOCIAL = 'social';

    public function column(): string
    {
        return 'in_'.$this->value;
    }

    /** The status an item gets when nobody picks one. */
    public function defaultStatus(): ContentStatus
    {
        return match ($this) {
            self::RAW => ContentStatus::NEW,
            self::ADS => ContentStatus::READY,
            self::SOCIAL => ContentStatus::TO_PUBLISH,
        };
    }
}
