-- Cover the filtering and ordering used by catalog, progress and social reads.
create index if not exists reviews_book_rating_idx on reviews (book_id, book_source, rating);
create index if not exists reactions_book_type_idx on book_reactions (book_id, reaction, book_source);
create index if not exists progress_user_updated_idx on reading_progress (user_id, updated_at desc);
create index if not exists shelf_user_updated_idx on shelf_items (user_id, updated_at desc);
create index if not exists reads_user_date_idx on book_reads (user_id, read_at);
create index if not exists profiles_created_idx on profiles (created_at desc);
create index if not exists books_created_idx on books (created_at desc);
