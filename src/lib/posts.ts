import { getCollection, type CollectionEntry } from 'astro:content';
import type { PostData } from '../content.config';
import { checkedProse, toPicture, type PictureView } from './site';

/**
 * The posts adapter (§5): the only file that reads the `posts` collection.
 * /posts, /posts/<slug>, the sitemap and llms.txt all ask it, and get view
 * models — never a `CollectionEntry`.
 */

type PostEntry = Omit<CollectionEntry<'posts'>, 'data'> & { data: PostData };

export interface PostView {
  path: string;
  slug: string;
  title: string;
  description: string;
  /** Publication day, UTC midnight (YAML dates carry no time). */
  date: Date;
  updated?: Date;
  cover?: PictureView;
  /** The body, already held to the prose vocabulary. */
  html: string;
}

/** The cover spans the narrow column: 40rem at most, twice that for dense screens. */
const COVER_WIDTHS = [480, 800, 1280];

let entries: Promise<PostEntry[]> | undefined;
/** Every post entry, newest first; one per slug. */
async function postEntries(): Promise<PostEntry[]> {
  entries ??= (async () => {
    const all = (await getCollection('posts')) as PostEntry[];
    const seen = new Map<string, string>();
    for (const entry of all) {
      const other = seen.get(entry.data.slug);
      if (other) {
        throw new Error(`posts: /posts/${entry.data.slug} is claimed by both ${other} and ${entry.id}. Each post needs its own slug.`);
      }
      seen.set(entry.data.slug, entry.id);
    }
    /* Newest first; same day, by title, so the order never depends on how the
       filesystem lists the files. */
    return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.data.title.localeCompare(b.data.title));
  })();
  return entries;
}

async function toView(entry: PostEntry): Promise<PostView> {
  const post = entry.data;
  if (!entry.body?.trim()) throw new Error(`posts: "${post.slug}" has no text below its front matter. A post is its body.`);
  return {
    path: `/posts/${post.slug}`,
    slug: post.slug,
    title: post.title,
    description: post.description,
    date: post.date,
    updated: post.updated,
    cover: post.cover && (await toPicture(post.cover, COVER_WIDTHS)),
    html: checkedProse(`posts: "${post.slug}"`, entry.rendered?.html ?? '', 'A picture goes in `cover`'),
  };
}

/** Every post, newest first, for /posts and /posts/<slug>. */
export async function getPosts(): Promise<PostView[]> {
  return Promise.all((await postEntries()).map(toView));
}

/** Every post's path and title — cheap, no images or bodies (the sitemap, llms.txt). */
export async function postIndex(): Promise<{ path: string; title: string; description: string }[]> {
  return (await postEntries()).map((e) => ({
    path: `/posts/${e.data.slug}`,
    title: e.data.title,
    description: e.data.description,
  }));
}

/**
 * A post's day, as words and as a machine date. Formatted in UTC: the date is
 * a calendar day, and reading it in the builder's timezone could print the day
 * before.
 */
export const formatDay = (d: Date, locale: string): { text: string; iso: string } => ({
  text: new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(d),
  iso: d.toISOString().slice(0, 10),
});
