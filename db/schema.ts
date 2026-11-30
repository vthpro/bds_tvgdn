import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const posts = sqliteTable('posts', {
  id: text('id').primaryKey(), slug: text('slug').notNull().unique(), data: text('data').notNull(),
  status: text('status').notNull(), views: integer('views').notNull().default(0),
  created: text('created').notNull(), updated: text('updated').notNull()
});
export const settings = sqliteTable('settings', { id: text('id').primaryKey(), data: text('data').notNull() });
export const events = sqliteTable('events', {
  id: text('id').primaryKey(), day: text('day').notNull(), kind: text('kind').notNull(),
  postId: text('post_id').notNull().default(''), visitor: text('visitor').notNull(), created: text('created').notNull()
});
export const uploads = sqliteTable('uploads', { key: text('key').primaryKey(), created: text('created').notNull() });
