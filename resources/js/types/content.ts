/** The shared Content library (super-admin/content/index). */

export type ContentSection = 'raw' | 'ads' | 'social';

export type ContentStatus =
    'new' | 'in_use' | 'ready' | 'to_publish' | 'published' | 'archived';

export type ContentCategory =
    | 'influencer'
    | 'ugc'
    | 'product_video'
    | 'footage'
    | 'product_image'
    | 'ad_creative'
    | 'ad_image'
    | 'social_post'
    | 'brand';

export type ContentType = 'video' | 'image';

/** Whose page it is: the super admin, an account manager, an editor. */
export type ContentScope = 'admin' | 'manager' | 'editor';

export type ContentPerson = { id: number; name: string; role: string };

export type ContentItem = {
    id: number;
    name: string;
    type: ContentType;
    category: ContentCategory;
    status: ContentStatus;
    sections: ContentSection[];
    business: { id: number; name: string } | null;
    product: { id: number; name: string } | null;
    uploader: ContentPerson | null;
    size: number;
    /** Seconds, for videos whose length the browser could read. */
    duration: number | null;
    created_at: string;
    url: string;
    download_url: string;
    is_new: boolean;
    can: { edit: boolean; status: boolean; delete: boolean };
};

export type ContentBusiness = { id: number; name: string };

export type ContentProduct = { id: number; name: string; business_id: number };

export type ContentFilters = {
    q: string;
    business: number | null;
    /** A product id, or 'general' for brand content with no product. */
    product: string | null;
    section: ContentSection | null;
    type: ContentType | null;
    by: number | null;
    status: ContentStatus | null;
    from: string | null;
    to: string | null;
    sort: 'new' | 'old' | 'name';
};

export type ContentPage = {
    data: ContentItem[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};

export type ContentLibraryProps = {
    scope: ContentScope;
    items: ContentPage;
    counts: Record<'all' | ContentSection, number>;
    filters: ContentFilters;
    businesses: ContentBusiness[];
    products: ContentProduct[];
    uploaders: ContentPerson[];
    me: number;
    limits: { video_mb: number; image_mb: number };
};
