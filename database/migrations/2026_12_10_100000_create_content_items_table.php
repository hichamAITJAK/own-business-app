<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The shared Content library: videos and images of a business (and
     * one of its products, or none for brand content), uploaded once by
     * the super admin, an account manager or a creatives editor.
     */
    public function up(): void
    {
        Schema::create('content_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name', 160);
            $table->string('type', 10);
            $table->string('category', 30);
            $table->string('status', 20);
            $table->boolean('in_raw')->default(false);
            $table->boolean('in_ads')->default(false);
            $table->boolean('in_social')->default(false);
            $table->string('path');
            $table->string('original_name')->nullable();
            $table->string('mime_type', 120)->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->unsignedInteger('duration')->nullable();
            $table->timestamps();

            $table->index(['business_id', 'created_at']);
            $table->index('created_at');
        });

        // When each person last opened the library: what came after is new.
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('content_seen_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('content_seen_at');
        });

        Schema::dropIfExists('content_items');
    }
};
