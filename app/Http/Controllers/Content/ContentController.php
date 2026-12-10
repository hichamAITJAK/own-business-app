<?php

namespace App\Http\Controllers\Content;

use App\Enums\ContentSection;
use App\Enums\ContentStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Content\SaveContentRequest;
use App\Models\Business;
use App\Models\ContentItem;
use App\Models\Product;
use App\Models\User;
use App\Services\Operations\Content\ContentService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The shared Content library. The same page opens from three menus
 * (super-admin.content, manager.content, creatives.content); the writes
 * and the files are shared (content.*). Rules: ContentService.
 */
class ContentController extends Controller
{
    private const PER_PAGE = 48;

    private const SORTS = ['new', 'old', 'name'];

    public function __construct(private readonly ContentService $content) {}

    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $filters = $this->filters($request);

        // What arrived since the last time the library was opened stays
        // marked "new" while the person filters around in this visit.
        if ($request->query() === [] && ! $request->header('X-Inertia-Partial-Data')) {
            $request->session()->put('content_new_since', ($user->content_seen_at ?? $user->created_at)?->toIso8601String());
            $this->content->markSeen($user);
        }
        $newSince = $request->session()->get('content_new_since');
        $newSince = is_string($newSince) ? Carbon::parse($newSince) : null;

        $base = $this->filtered($this->content->visibleTo($user), $filters);

        $counts = ['all' => (clone $base)->count()];
        foreach (ContentSection::cases() as $section) {
            $counts[$section->value] = (clone $base)->where($section->column(), true)->count();
        }

        $items = (clone $base)
            ->when($filters['section'], fn (Builder $q, string $section) => $q->where(ContentSection::from($section)->column(), true))
            ->with(['business:id,name', 'product:id,name', 'uploader:id,name,role'])
            ->when($filters['sort'] === 'name', fn (Builder $q) => $q->orderBy('name'))
            ->when($filters['sort'] === 'old', fn (Builder $q) => $q->oldest()->oldest('id'))
            ->when($filters['sort'] === 'new', fn (Builder $q) => $q->latest()->latest('id'))
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        $newIds = $newSince === null ? [] : array_values(array_map(intval(...), $this->content->newSince($user, $newSince)
            ->whereIn('id', $items->getCollection()->pluck('id'))
            ->pluck('id')
            ->all()));

        $businessIds = $this->content->businessIds($user);
        $businesses = Business::query()
            ->when($businessIds !== null, fn (Builder $q) => $q->whereIn('id', $businessIds))
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('super-admin/content/index', [
            'scope' => match ($user->role) {
                UserRole::SUPER_ADMIN => 'admin',
                UserRole::ACCOUNT_MANAGER => 'manager',
                default => 'editor',
            },
            'items' => [
                'data' => $items->getCollection()->map(fn (ContentItem $item) => $this->present($user, $item, $newIds))->values(),
                'current_page' => $items->currentPage(),
                'last_page' => $items->lastPage(),
                'total' => $items->total(),
                'prev_page_url' => $items->previousPageUrl(),
                'next_page_url' => $items->nextPageUrl(),
            ],
            'counts' => $counts,
            'filters' => $filters,
            'businesses' => $businesses->map(fn (Business $b) => ['id' => $b->id, 'name' => $b->name])->values(),
            'products' => Product::withoutGlobalScopes()
                ->whereIn('business_id', $businesses->pluck('id'))
                ->where('is_test', false)
                ->orderBy('name')
                ->get(['id', 'name', 'business_id'])
                ->map(fn (Product $p) => ['id' => $p->id, 'name' => $p->name, 'business_id' => $p->business_id])
                ->values(),
            'uploaders' => User::query()
                ->whereIn('id', $this->content->visibleTo($user)->whereNotNull('uploaded_by')->select('uploaded_by'))
                ->orderBy('name')
                ->get(['id', 'name', 'role'])
                ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name, 'role' => $u->role->value])
                ->values(),
            'me' => $user->id,
            'limits' => [
                'video_mb' => intdiv(SaveContentRequest::MAX_VIDEO_KB, 1024),
                'image_mb' => intdiv(SaveContentRequest::MAX_IMAGE_KB, 1024),
            ],
        ]);
    }

    public function store(SaveContentRequest $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $file = $request->file('file');
        abort_unless($file !== null, 422);

        $this->content->store($user, $file, $request->content());

        return back();
    }

    public function update(SaveContentRequest $request, ContentItem $item): RedirectResponse
    {
        abort_unless($this->content->canEdit($request->user(), $item), 403);

        $data = $request->content();
        $this->content->update($item, [
            ...$data,
            'category' => (string) $data['category'],
            'status' => (string) $data['status'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Changes saved.')]);

        return back();
    }

    public function status(Request $request, ContentItem $item): RedirectResponse
    {
        abort_unless($this->content->canChangeStatus($request->user(), $item), 403);

        $data = $request->validate(['status' => ['required', Rule::enum(ContentStatus::class)]]);
        $this->content->updateStatus($item, ContentStatus::from($data['status']));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Status changed.')]);

        return back();
    }

    public function destroy(Request $request, ContentItem $item): RedirectResponse
    {
        abort_unless($this->content->canDelete($request->user(), $item), 403);

        $this->content->delete($item);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Content deleted.')]);

        return back();
    }

    /** The file itself, inline (preview, thumbnails) or as a download. */
    public function file(Request $request, ContentItem $item): BinaryFileResponse
    {
        abort_unless($this->content->canSee($request->user(), $item), 404);

        $disk = Storage::disk(ContentItem::DISK);
        abort_unless($disk->exists($item->path), 404);

        $headers = [
            'Content-Type' => $item->mime_type ?: 'application/octet-stream',
            'Cache-Control' => 'private, max-age=86400',
        ];

        if ($request->boolean('download')) {
            $extension = pathinfo($item->path, PATHINFO_EXTENSION);

            return response()->download(
                $disk->path($item->path),
                (Str::slug($item->name) ?: 'content').($extension ? '.'.$extension : ''),
                $headers,
            );
        }

        return response()->file($disk->path($item->path), $headers);
    }

    /**
     * @return array{q: string, business: int|null, product: string|null, section: string|null, type: string|null, by: int|null, status: string|null, from: string|null, to: string|null, sort: string}
     */
    private function filters(Request $request): array
    {
        $date = fn (string $key) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $request->query($key)) ? (string) $request->query($key) : null;
        $one = fn (string $key, array $allowed) => in_array($request->query($key), $allowed, true) ? (string) $request->query($key) : null;
        $product = (string) $request->query('product', '');

        return [
            'q' => Str::limit(trim((string) $request->query('q', '')), 100, ''),
            'business' => $request->integer('business') ?: null,
            'product' => $product === 'general' || ctype_digit($product) ? $product : null,
            'section' => $one('section', array_column(ContentSection::cases(), 'value')),
            'type' => $one('type', ['video', 'image']),
            'by' => $request->integer('by') ?: null,
            'status' => $one('status', array_column(ContentStatus::cases(), 'value')),
            'from' => $date('from'),
            'to' => $date('to'),
            'sort' => $one('sort', self::SORTS) ?? 'new',
        ];
    }

    /**
     * Every filter but the section, which the tabs count across.
     *
     * @param  Builder<ContentItem>  $query
     * @param  array{q: string, business: int|null, product: string|null, section: string|null, type: string|null, by: int|null, status: string|null, from: string|null, to: string|null, sort: string}  $filters
     * @return Builder<ContentItem>
     */
    private function filtered(Builder $query, array $filters): Builder
    {
        return $query
            ->when($filters['business'], fn (Builder $q, int $id) => $q->where('business_id', $id))
            ->when($filters['product'] === 'general', fn (Builder $q) => $q->whereNull('product_id'))
            ->when($filters['product'] !== null && $filters['product'] !== 'general', fn (Builder $q) => $q->where('product_id', (int) $filters['product']))
            ->when($filters['type'], fn (Builder $q, string $type) => $q->where('type', $type))
            ->when($filters['by'], fn (Builder $q, int $id) => $q->where('uploaded_by', $id))
            ->when($filters['status'], fn (Builder $q, string $status) => $q->where('status', $status))
            ->when($filters['from'], fn (Builder $q, string $from) => $q->where('created_at', '>=', Carbon::parse($from)->startOfDay()))
            ->when($filters['to'], fn (Builder $q, string $to) => $q->where('created_at', '<=', Carbon::parse($to)->endOfDay()))
            ->when($filters['q'] !== '', function (Builder $q) use ($filters) {
                foreach (preg_split('/\s+/', $filters['q']) ?: [] as $word) {
                    $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $word).'%';
                    $q->where(fn (Builder $w) => $w
                        ->where('name', 'like', $like)
                        ->orWhereHas('business', fn (Builder $b) => $b->where('name', 'like', $like))
                        ->orWhereHas('product', fn (Builder $p) => $p->where('name', 'like', $like)));
                }
            });
    }

    /**
     * @param  list<int>  $newIds
     * @return array<string, mixed>
     */
    private function present(User $user, ContentItem $item, array $newIds): array
    {
        $url = route('content.file', $item);

        return [
            'id' => $item->id,
            'name' => $item->name,
            'type' => $item->type,
            'category' => $item->category->value,
            'status' => $item->status->value,
            'sections' => array_map(fn (ContentSection $s) => $s->value, $item->sections()),
            'business' => $item->business ? ['id' => $item->business->id, 'name' => $item->business->name] : null,
            'product' => $item->product ? ['id' => $item->product->id, 'name' => $item->product->name] : null,
            'uploader' => $item->uploader ? ['id' => $item->uploader->id, 'name' => $item->uploader->name, 'role' => $item->uploader->role->value] : null,
            'size' => $item->size,
            'duration' => $item->duration,
            'created_at' => $item->created_at->toIso8601String(),
            'url' => $url,
            'download_url' => $url.'?download=1',
            'is_new' => in_array($item->id, $newIds, true),
            'can' => [
                'edit' => $this->content->canEdit($user, $item),
                'status' => $this->content->canChangeStatus($user, $item),
                'delete' => $this->content->canDelete($user, $item),
            ],
        ];
    }
}
