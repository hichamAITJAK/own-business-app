<?php

namespace App\Enums;

/** What a Content library item is. */
enum ContentCategory: string
{
    case INFLUENCER = 'influencer';
    case UGC = 'ugc';
    case PRODUCT_VIDEO = 'product_video';
    case FOOTAGE = 'footage';
    case PRODUCT_IMAGE = 'product_image';
    case AD_CREATIVE = 'ad_creative';
    case AD_IMAGE = 'ad_image';
    case SOCIAL_POST = 'social_post';
    case BRAND = 'brand';
}
