<?php

namespace App\Http\Requests\Content;

use App\Enums\ContentCategory;
use App\Enums\ContentSection;
use App\Enums\ContentStatus;
use App\Models\Business;
use App\Models\Product;
use App\Services\Operations\Content\ContentService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * A Content library item: one file per upload (the page sends them one by
 * one, each with its progress), or its details on edit. The business must
 * be one the person may use, the product one of that business.
 */
class SaveContentRequest extends FormRequest
{
    /** Kilobytes. */
    public const MAX_VIDEO_KB = 512_000;

    public const MAX_IMAGE_KB = 20_480;

    public function authorize(): bool
    {
        return $this->user()?->can('use-content') ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $creating = $this->isMethod('post');

        return [
            'file' => $creating
                ? ['required', 'file', 'mimetypes:video/*,image/*', 'max:'.self::MAX_VIDEO_KB]
                : ['prohibited'],
            'name' => ['required', 'string', 'max:160'],
            'business_id' => ['required', 'integer', Rule::exists(Business::class, 'id')],
            'product_id' => [
                'nullable',
                'integer',
                Rule::exists(Product::class, 'id')->where('business_id', $this->integer('business_id')),
            ],
            'category' => [$creating ? 'nullable' : 'required', Rule::enum(ContentCategory::class)],
            'status' => [$creating ? 'nullable' : 'required', Rule::enum(ContentStatus::class)],
            'sections' => ['required', 'array', 'min:1', 'max:3'],
            'sections.*' => ['distinct', Rule::enum(ContentSection::class)],
            'duration' => ['nullable', 'integer', 'min:0', 'max:86400'],
        ];
    }

    /** @return array<int, callable> */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                $file = $this->file('file');

                if ($file instanceof UploadedFile
                    && str_starts_with((string) $file->getMimeType(), 'image/')
                    && $file->getSize() > self::MAX_IMAGE_KB * 1024) {
                    $validator->errors()->add('file', __('Images are 20 MB at most.'));
                }

                $business = $this->integer('business_id');

                if ($business > 0 && ! app(ContentService::class)->canUploadTo($this->user(), $business)) {
                    $validator->errors()->add('business_id', __('You do not work for this business.'));
                }
            },
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'business_id' => __('business'),
            'product_id' => __('product'),
            'sections' => __('section'),
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'sections.required' => __('Choose at least one section.'),
            'file.max' => __('Videos are 500 MB at most.'),
            'file.mimetypes' => __('Upload a video or an image.'),
        ];
    }

    /**
     * @return array{name: string, business_id: int, product_id: int|null, category: string|null, status: string|null, sections: list<string>, duration: int|null}
     */
    public function content(): array
    {
        /** @var list<string> $sections */
        $sections = array_values((array) $this->validated('sections'));

        return [
            'name' => trim((string) $this->validated('name')),
            'business_id' => $this->integer('business_id'),
            'product_id' => $this->filled('product_id') ? $this->integer('product_id') : null,
            'category' => $this->validated('category'),
            'status' => $this->validated('status'),
            'sections' => $sections,
            'duration' => $this->filled('duration') ? $this->integer('duration') : null,
        ];
    }
}
