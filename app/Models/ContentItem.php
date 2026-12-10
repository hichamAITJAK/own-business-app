<?php

namespace App\Models;

use App\Enums\ContentCategory;
use App\Enums\ContentSection;
use App\Enums\ContentStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One video or image of the shared Content library. Platform-wide like
 * Creatives (the super admin, account managers and creatives editors use
 * it), so it carries no BusinessScope: who sees what is
 * ContentService::visibleTo. The file is stored once, on the private disk,
 * and served only through ContentController::file.
 *
 * @property int $id
 * @property int $business_id
 * @property int|null $product_id
 * @property int|null $uploaded_by
 * @property string $name
 * @property string $type
 * @property ContentCategory $category
 * @property ContentStatus $status
 * @property bool $in_raw
 * @property bool $in_ads
 * @property bool $in_social
 * @property string $path
 * @property string|null $original_name
 * @property string|null $mime_type
 * @property int $size
 * @property int|null $duration
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
#[Fillable(['business_id', 'product_id', 'uploaded_by', 'name', 'type', 'category', 'status', 'in_raw', 'in_ads', 'in_social', 'path', 'original_name', 'mime_type', 'size', 'duration'])]
class ContentItem extends Model
{
    public const DISK = 'local';

    protected function casts(): array
    {
        return [
            'category' => ContentCategory::class,
            'status' => ContentStatus::class,
            'in_raw' => 'boolean',
            'in_ads' => 'boolean',
            'in_social' => 'boolean',
            'size' => 'integer',
            'duration' => 'integer',
        ];
    }

    /** @return BelongsTo<Business, $this> */
    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    /**
     * The business's product. Read past BusinessScope: staff have a
     * business open, which must not hide the products of the others.
     *
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withoutGlobalScopes();
    }

    /** @return BelongsTo<User, $this> */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    /** @return list<ContentSection> */
    public function sections(): array
    {
        return array_values(array_filter(
            ContentSection::cases(),
            fn (ContentSection $section) => (bool) $this->{$section->column()},
        ));
    }

    public function inSection(ContentSection $section): bool
    {
        return (bool) $this->{$section->column()};
    }
}
