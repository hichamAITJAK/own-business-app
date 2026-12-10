<?php

use App\Enums\ContentStatus;
use App\Enums\UserRole;
use App\Models\Business;
use App\Models\ContentItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake(ContentItem::DISK);
});

function contentBusiness(string $name = 'Glow Beauty', ?User $manager = null): Business
{
    $business = Business::create(['name' => $name, 'slug' => str($name)->slug().'-'.uniqid()]);
    $business->forceFill(['account_manager_id' => $manager?->id])->save();

    return $business;
}

function contentManager(): User
{
    return User::factory()->create(['business_id' => null, 'role' => UserRole::ACCOUNT_MANAGER]);
}

function contentEditor(): User
{
    return User::factory()->create(['business_id' => null, 'role' => UserRole::CREATIVES_EDITOR]);
}

function contentProduct(Business $business, string $name = 'Vitamin C serum'): Product
{
    return Product::withoutGlobalScopes()->create([
        'business_id' => $business->id,
        'name' => $name,
        'price' => 199,
    ]);
}

function contentUpload(Business $business, array $overrides = []): array
{
    return [
        'file' => UploadedFile::fake()->create('unboxing.mp4', 2048, 'video/mp4'),
        'name' => 'Influencer unboxing',
        'business_id' => $business->id,
        'product_id' => null,
        'sections' => ['raw'],
        ...$overrides,
    ];
}

function contentItem(Business $business, ?User $by, array $overrides = []): ContentItem
{
    $path = 'content/x-'.uniqid().'.jpg';
    Storage::disk(ContentItem::DISK)->put($path, 'img');

    return ContentItem::create([
        'business_id' => $business->id,
        'uploaded_by' => $by?->id,
        'name' => 'Packshot',
        'type' => 'image',
        'category' => 'product_image',
        'status' => 'new',
        'in_raw' => true,
        'path' => $path,
        'mime_type' => 'image/jpeg',
        'size' => 3,
        ...$overrides,
    ]);
}

test('an account manager uploads raw content for a business he holds, stored once', function () {
    $manager = contentManager();
    $business = contentBusiness(manager: $manager);
    $product = contentProduct($business);

    $this->actingAs($manager)
        ->post(route('content.store'), contentUpload($business, ['product_id' => $product->id, 'duration' => 42]))
        ->assertSessionHasNoErrors();

    $item = ContentItem::sole();

    expect($item->uploaded_by)->toBe($manager->id)
        ->and($item->business_id)->toBe($business->id)
        ->and($item->product_id)->toBe($product->id)
        ->and($item->type)->toBe('video')
        ->and($item->duration)->toBe(42)
        ->and($item->in_raw)->toBeTrue()
        ->and($item->in_ads)->toBeFalse()
        // Defaults from the section and the file.
        ->and($item->status)->toBe(ContentStatus::NEW)
        ->and($item->category->value)->toBe('footage');

    Storage::disk(ContentItem::DISK)->assertExists($item->path);
});

test('the product must belong to the chosen business, and the business to the person', function () {
    $manager = contentManager();
    $mine = contentBusiness('Mine', $manager);
    $other = contentBusiness('Other');
    $foreign = contentProduct($other);

    $this->actingAs($manager)
        ->post(route('content.store'), contentUpload($mine, ['product_id' => $foreign->id]))
        ->assertSessionHasErrors('product_id');

    $this->actingAs($manager)
        ->post(route('content.store'), contentUpload($other))
        ->assertSessionHasErrors('business_id');

    $this->actingAs($manager)
        ->post(route('content.store'), contentUpload($mine, ['sections' => []]))
        ->assertSessionHasErrors('sections');

    $this->actingAs($manager)
        ->post(route('content.store'), contentUpload($mine, ['file' => UploadedFile::fake()->create('brief.pdf', 10, 'application/pdf')]))
        ->assertSessionHasErrors('file');

    expect(ContentItem::count())->toBe(0);
});

test('everyone of the three sees the library from his own menu, scoped to his businesses', function () {
    $admin = superAdmin();
    $manager = contentManager();
    $editor = contentEditor();
    $held = contentBusiness('Held', $manager);
    $other = contentBusiness('Other');

    contentItem($held, $admin, ['name' => 'Held item']);
    contentItem($other, $admin, ['name' => 'Other item', 'in_raw' => false, 'in_ads' => true]);

    $this->actingAs($admin)->get(route('super-admin.content'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('super-admin/content/index')
            ->where('scope', 'admin')
            ->has('items.data', 2)
            ->where('counts.ads', 1));

    $this->actingAs($editor)->get(route('creatives.content'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope', 'editor')->has('items.data', 2));

    $this->actingAs($manager)->get(route('manager.content'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('scope', 'manager')
            ->has('items.data', 1)
            ->where('items.data.0.name', 'Held item')
            ->has('businesses', 1));

    // Nobody else gets in.
    $this->actingAs(makeBusinessUser())->get(route('creatives.content'))->assertForbidden();
    $this->actingAs(makeBusinessUser())->post(route('content.store'), contentUpload($held))->assertForbidden();
});

test('filters combine: business, product, section, type and search', function () {
    $admin = superAdmin();
    $glow = contentBusiness('Glow Beauty');
    $atlas = contentBusiness('Atlas Home');
    $serum = contentProduct($glow, 'Vitamin C serum');
    $cream = contentProduct($glow, 'Day cream');

    contentItem($glow, $admin, ['name' => 'Serum hook V1', 'product_id' => $serum->id, 'in_raw' => false, 'in_ads' => true, 'type' => 'video']);
    contentItem($glow, $admin, ['name' => 'Serum square', 'product_id' => $serum->id, 'in_raw' => false, 'in_ads' => true]);
    contentItem($glow, $admin, ['name' => 'Cream UGC', 'product_id' => $cream->id]);
    contentItem($glow, $admin, ['name' => 'Brand lookbook']);
    contentItem($atlas, $admin, ['name' => 'Lamp ad', 'in_raw' => false, 'in_ads' => true]);

    $this->actingAs($admin)
        ->get(route('super-admin.content', ['business' => $glow->id, 'product' => $serum->id, 'section' => 'ads']))
        ->assertInertia(fn ($page) => $page->has('items.data', 2)->where('counts.all', 2)->where('counts.raw', 0));

    $this->actingAs($admin)
        ->get(route('super-admin.content', ['business' => $glow->id, 'product' => $serum->id, 'section' => 'ads', 'type' => 'video']))
        ->assertInertia(fn ($page) => $page->has('items.data', 1)->where('items.data.0.name', 'Serum hook V1'));

    $this->actingAs($admin)
        ->get(route('super-admin.content', ['business' => $glow->id, 'product' => 'general']))
        ->assertInertia(fn ($page) => $page->has('items.data', 1)->where('items.data.0.name', 'Brand lookbook'));

    $this->actingAs($admin)
        ->get(route('super-admin.content', ['q' => 'atlas']))
        ->assertInertia(fn ($page) => $page->has('items.data', 1)->where('items.data.0.name', 'Lamp ad'));
});

test('limited management: own uploads in full, status by section, deleting is the admin or the uploader', function () {
    $admin = superAdmin();
    $manager = contentManager();
    $editor = contentEditor();
    $business = contentBusiness(manager: $manager);

    $raw = contentItem($business, $admin, ['name' => 'Raw by admin']);
    $ads = contentItem($business, $admin, ['name' => 'Ad by admin', 'in_raw' => false, 'in_ads' => true]);
    $social = contentItem($business, $admin, ['name' => 'Post by admin', 'in_raw' => false, 'in_social' => true]);
    $own = contentItem($business, $editor, ['name' => 'Editor upload']);

    $edit = fn (ContentItem $item) => [
        'name' => 'Renamed', 'business_id' => $business->id, 'product_id' => null,
        'category' => 'brand', 'status' => 'ready', 'sections' => ['raw', 'social'],
    ];

    // The account manager moves the status of Raw and Social, not of Ads.
    $this->actingAs($manager)->put(route('content.status', $raw), ['status' => 'in_use'])->assertRedirect();
    $this->actingAs($manager)->put(route('content.status', $social), ['status' => 'published'])->assertRedirect();
    $this->actingAs($manager)->put(route('content.status', $ads), ['status' => 'archived'])->assertForbidden();
    // ...and edits no details of what he did not upload.
    $this->actingAs($manager)->put(route('content.update', $raw), $edit($raw))->assertForbidden();

    // The editor: Social status only, his own upload in full.
    $this->actingAs($editor)->put(route('content.status', $raw), ['status' => 'archived'])->assertForbidden();
    $this->actingAs($editor)->put(route('content.status', $social), ['status' => 'to_publish'])->assertRedirect();
    $this->actingAs($editor)->put(route('content.update', $own), $edit($own))->assertSessionHasNoErrors();

    expect($raw->fresh()->status)->toBe(ContentStatus::IN_USE)
        ->and($social->fresh()->status)->toBe(ContentStatus::TO_PUBLISH)
        ->and($ads->fresh()->status)->toBe(ContentStatus::NEW)
        ->and($own->fresh()->name)->toBe('Renamed')
        ->and($own->fresh()->in_social)->toBeTrue();

    // Deleting: never someone else's, always the admin.
    $this->actingAs($manager)->delete(route('content.destroy', $raw))->assertForbidden();
    $this->actingAs($editor)->delete(route('content.destroy', $own))->assertRedirect();
    $this->actingAs($admin)->delete(route('content.destroy', $ads))->assertRedirect();

    expect(ContentItem::pluck('name')->sort()->values()->all())->toBe(['Post by admin', 'Raw by admin']);
    Storage::disk(ContentItem::DISK)->assertMissing($ads->path);
});

test('files are served only to who may see them, inline or as a download', function () {
    $manager = contentManager();
    $mine = contentBusiness('Mine', $manager);
    $other = contentBusiness('Other');
    $item = contentItem($mine, superAdmin(), ['name' => 'Serum packshot']);
    $hidden = contentItem($other, superAdmin());

    $this->actingAs($manager)->get(route('content.file', $item))->assertOk();
    $this->actingAs($manager)->get(route('content.file', [$item, 'download' => 1]))
        ->assertOk()
        ->assertDownload('serum-packshot.jpg');
    $this->actingAs($manager)->get(route('content.file', $hidden))->assertNotFound();
});

test('what others add shows in the menu until the library is opened', function () {
    $admin = superAdmin();
    $manager = contentManager();
    $editor = contentEditor();
    $business = contentBusiness(manager: $manager);

    $this->travel(-1)->hours();
    $editor->forceFill(['content_seen_at' => now()])->save();
    $this->travelBack();

    contentItem($business, $manager, ['name' => 'New UGC']);
    contentItem($business, $editor, ['name' => 'His own']);

    $this->actingAs($editor)->get(route('creatives.index'))
        ->assertInertia(fn ($page) => $page->where('contentNew', 1));

    $this->actingAs($editor)->get(route('creatives.content'))
        ->assertInertia(fn ($page) => $page->where('items.data', fn ($items) => collect($items)->firstWhere('name', 'New UGC')['is_new'] === true
            && collect($items)->firstWhere('name', 'His own')['is_new'] === false));

    $this->actingAs($editor)->get(route('creatives.index'))
        ->assertInertia(fn ($page) => $page->where('contentNew', 0));

    // Not shared with the roles outside the library.
    $this->actingAs(makeBusinessUser())->get(route('dashboard'))
        ->assertInertia(fn ($page) => $page->where('contentNew', null));
});
