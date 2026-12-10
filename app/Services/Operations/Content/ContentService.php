<?php

namespace App\Services\Operations\Content;

use App\Enums\ContentCategory;
use App\Enums\ContentSection;
use App\Enums\ContentStatus;
use App\Enums\UserRole;
use App\Models\ContentItem;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * The shared Content library: every rule of who sees, uploads, edits and
 * deletes an item lives here (PRD §3, Content).
 *
 * - Super admin: everything, in every business.
 * - Account manager: the businesses he holds. He edits what he uploaded
 *   and moves the status of Raw and Social media items.
 * - Creatives editor: every business. He edits what he uploaded and
 *   moves the status of Social media items.
 * - Deleting: the super admin, or whoever uploaded the item.
 */
class ContentService
{
    public const ROLES = [UserRole::SUPER_ADMIN, UserRole::ACCOUNT_MANAGER, UserRole::CREATIVES_EDITOR];

    /** Sections whose items' status a role may move, beyond its own uploads. */
    private const STATUS_SECTIONS = [
        UserRole::ACCOUNT_MANAGER->value => [ContentSection::RAW, ContentSection::SOCIAL],
        UserRole::CREATIVES_EDITOR->value => [ContentSection::SOCIAL],
    ];

    public function uses(User $user): bool
    {
        return in_array($user->role, self::ROLES, true);
    }

    /**
     * The businesses a person may see and upload to; null means all of
     * them.
     *
     * @return list<int>|null
     */
    public function businessIds(User $user): ?array
    {
        return match ($user->role) {
            UserRole::SUPER_ADMIN, UserRole::CREATIVES_EDITOR => null,
            UserRole::ACCOUNT_MANAGER => array_values(array_map(intval(...), $user->managedBusinesses()->pluck('id')->all())),
            default => [],
        };
    }

    /** @return Builder<ContentItem> */
    public function visibleTo(User $user): Builder
    {
        $query = ContentItem::query();

        if (! $this->uses($user)) {
            return $query->whereRaw('1 = 0');
        }

        $ids = $this->businessIds($user);

        return $ids === null ? $query : $query->whereIn('business_id', $ids);
    }

    public function canSee(User $user, ContentItem $item): bool
    {
        if (! $this->uses($user)) {
            return false;
        }

        $ids = $this->businessIds($user);

        return $ids === null || in_array($item->business_id, $ids, true);
    }

    public function canUploadTo(User $user, int $businessId): bool
    {
        if (! $this->uses($user)) {
            return false;
        }

        $ids = $this->businessIds($user);

        return $ids === null || in_array($businessId, $ids, true);
    }

    /** Change every detail: name, sections, business, product, category. */
    public function canEdit(User $user, ContentItem $item): bool
    {
        return $this->canSee($user, $item)
            && ($user->role === UserRole::SUPER_ADMIN || $item->uploaded_by === $user->id);
    }

    public function canChangeStatus(User $user, ContentItem $item): bool
    {
        if ($this->canEdit($user, $item)) {
            return true;
        }

        if (! $this->canSee($user, $item)) {
            return false;
        }

        foreach (self::STATUS_SECTIONS[$user->role->value] ?? [] as $section) {
            if ($item->inSection($section)) {
                return true;
            }
        }

        return false;
    }

    public function canDelete(User $user, ContentItem $item): bool
    {
        return $this->canEdit($user, $item);
    }

    /**
     * Stores the file once and files it in the library.
     *
     * @param  array{name: string, business_id: int, product_id: int|null, category: string|null, status: string|null, sections: list<string>, duration: int|null}  $data
     */
    public function store(User $user, UploadedFile $file, array $data): ContentItem
    {
        $mime = (string) $file->getMimeType();
        $type = str_starts_with($mime, 'video/') ? 'video' : 'image';
        $sections = $this->sections($data['sections']);

        $path = $file->storeAs(
            'content',
            Str::uuid()->toString().'.'.($file->guessExtension() ?: $file->getClientOriginalExtension() ?: 'bin'),
            ContentItem::DISK,
        );

        if ($path === false) {
            throw new RuntimeException('The file could not be stored.');
        }

        return ContentItem::create([
            'business_id' => $data['business_id'],
            'product_id' => $data['product_id'],
            'uploaded_by' => $user->id,
            'name' => $data['name'],
            'type' => $type,
            'category' => $data['category'] ?? $this->defaultCategory($sections[0], $type)->value,
            'status' => $data['status'] ?? $sections[0]->defaultStatus()->value,
            ...$this->sectionColumns($sections),
            'path' => $path,
            'original_name' => Str::limit($file->getClientOriginalName(), 250, ''),
            'mime_type' => $mime,
            'size' => (int) $file->getSize(),
            'duration' => $type === 'video' ? $data['duration'] : null,
        ]);
    }

    /**
     * @param  array{name: string, business_id: int, product_id: int|null, category: string, status: string, sections: list<string>}  $data
     */
    public function update(ContentItem $item, array $data): ContentItem
    {
        $item->update([
            'name' => $data['name'],
            'business_id' => $data['business_id'],
            'product_id' => $data['product_id'],
            'category' => $data['category'],
            'status' => $data['status'],
            ...$this->sectionColumns($this->sections($data['sections'])),
        ]);

        return $item;
    }

    public function updateStatus(ContentItem $item, ContentStatus $status): ContentItem
    {
        $item->update(['status' => $status]);

        return $item;
    }

    public function delete(ContentItem $item): void
    {
        Storage::disk(ContentItem::DISK)->delete($item->path);
        $item->delete();
    }

    /** Items others put in the library since this person last opened it. */
    public function newCount(User $user): int
    {
        return $this->newSince($user, $user->content_seen_at ?? $user->created_at)->count();
    }

    /**
     * @return Builder<ContentItem>
     */
    public function newSince(User $user, ?CarbonInterface $since): Builder
    {
        return $this->visibleTo($user)
            ->where(fn (Builder $q) => $q->whereNull('uploaded_by')->orWhere('uploaded_by', '!=', $user->id))
            ->when($since, fn (Builder $q) => $q->where('created_at', '>', $since));
    }

    public function markSeen(User $user): void
    {
        $user->forceFill(['content_seen_at' => now()])->saveQuietly();
    }

    /**
     * @param  list<string>  $values
     * @return list<ContentSection>
     */
    private function sections(array $values): array
    {
        $sections = array_values(array_filter(
            ContentSection::cases(),
            fn (ContentSection $section) => in_array($section->value, $values, true),
        ));

        if ($sections === []) {
            throw new RuntimeException('Content needs at least one section.');
        }

        return $sections;
    }

    /**
     * @param  list<ContentSection>  $sections
     * @return array<string, bool>
     */
    private function sectionColumns(array $sections): array
    {
        $columns = [];

        foreach (ContentSection::cases() as $section) {
            $columns[$section->column()] = in_array($section, $sections, true);
        }

        return $columns;
    }

    private function defaultCategory(ContentSection $section, string $type): ContentCategory
    {
        $video = $type === 'video';

        return match ($section) {
            ContentSection::ADS => $video ? ContentCategory::AD_CREATIVE : ContentCategory::AD_IMAGE,
            ContentSection::SOCIAL => ContentCategory::SOCIAL_POST,
            ContentSection::RAW => $video ? ContentCategory::FOOTAGE : ContentCategory::PRODUCT_IMAGE,
        };
    }
}
